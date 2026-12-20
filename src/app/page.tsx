"use client";

import { ArrowRight, Camera, CircleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { LogoChoppBi } from "@/components/IconesChopp";
import { AvisoRetrospectiva } from "@/components/AvisoRetrospectiva";
import { CameraAvatar, type FotoAvatar } from "@/components/CameraAvatar";
import { Creditos } from "@/components/Creditos";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SeletorEquipe } from "@/components/SeletorEquipe";
import { Spinner } from "@/components/ui/spinner";
import { esquecerToken, idEnvio, lerResposta, salvarToken, useToken } from "@/lib/cliente";

function destinoSeguro(bruto: string | null) {
  if (bruto && ["/inicio", "/dashboard", "/copo", "/feed", "/linha-do-tempo", "/perfil"].includes(bruto)) return bruto;
  return "/inicio";
}

function CadastroConteudo() {
  const router = useRouter();
  const parametros = useSearchParams();
  const destino = destinoSeguro(parametros.get("destino"));
  const cadastroInvalido = parametros.get("cadastro") === "invalido";
  const conviteInvalido = parametros.get("convite") === "invalido";

  const token = useToken();
  const [verificado, setVerificado] = useState(false);
  const [nome, setNome] = useState("");
  const [area, setArea] = useState("");
  const [aceito, setAceito] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [validar, setValidar] = useState(false);
  const [semConvite, setSemConvite] = useState(false);
  const [fotoPerfil, setFotoPerfil] = useState<FotoAvatar | null>(null);
  const [cameraAberta, setCameraAberta] = useState(false);
  const [encerrada, setEncerrada] = useState(false);
  const envio = useRef(false);
  const tentativa = useRef<{ nome: string; area: string; id: string } | null>(null);

  useEffect(() => {
    if (!token) return;
    const controle = new AbortController();

    fetch("/api/eu", { headers: { "x-token": token }, signal: controle.signal })
      .then((resposta) => {
        if (resposta.ok) {
          router.replace(destino);
        } else if (resposta.status === 404) {
          esquecerToken();
          router.replace("/?cadastro=invalido");
          setVerificado(true);
        } else if (resposta.status === 403) {
          setSemConvite(true);
          setVerificado(true);
        } else {
          throw new Error();
        }
      })
      .catch(() => {
        if (!controle.signal.aborted) router.replace(destino);
      });

    return () => controle.abort();
  }, [destino, router, token]);

  useEffect(() => {
    const controle = new AbortController();
    fetch("/api/areas", { signal: controle.signal })
      .then((resposta) => {
        if (resposta.status === 403) setSemConvite(true);
        else setEncerrada(resposta.headers.get("x-festa-encerrada") === "1");
      })
      .catch(() => {});
    return () => controle.abort();
  }, []);

  const areaDigitada = area;

  const erroNome = validar && nome.trim().length < 2;
  const erroArea = validar && !areaDigitada;

  async function enviarCadastro() {
    if (envio.current || !aceito) return;
    setValidar(true);
    setErro("");

    if (nome.trim().length < 2 || !areaDigitada) {
      document.getElementById(nome.trim().length < 2 ? "nome" : "area")?.focus();
      return;
    }

    envio.current = true;
    setEnviando(true);
    try {
      const nomeDigitado = nome.trim();
      if (tentativa.current?.nome !== nomeDigitado || tentativa.current?.area !== areaDigitada) {
        tentativa.current = { nome: nomeDigitado, area: areaDigitada, id: idEnvio() };
      }
      const resposta = await fetch("/api/participantes", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-envio-id": tentativa.current.id },
        body: JSON.stringify({
          nome: nomeDigitado,
          area: areaDigitada,
        }),
      });

      if (resposta.status === 423) {
        setEncerrada(true);
        return;
      }
      const dados = await lerResposta<{ token: string }>(resposta);
      salvarToken(dados.token);
      if (fotoPerfil) {
        // A foto é um extra: se o envio falhar, a pessoa entra mesmo assim e troca depois no perfil.
        const formulario = new FormData();
        formulario.set("nome", nomeDigitado);
        formulario.set("area", areaDigitada);
        formulario.set("foto", fotoPerfil.blob, "perfil.jpg");
        await fetch("/api/eu", { method: "PATCH", headers: { "x-token": dados.token }, body: formulario }).catch(() => null);
      }
      router.replace(destino);
    } catch (falha) {
      setErro(falha instanceof TypeError ? "Confira sua conexão e tente entrar novamente." : (falha as Error).message);
      envio.current = false;
      setEnviando(false);
    }
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void enviarCadastro();
  }

  return (
    <>
    <main inert={cameraAberta} className="mx-auto flex w-full max-w-[512px] flex-1 flex-col px-4 pt-5 pb-8 sm:pt-10">
      <header className="flex items-center gap-2.5 border-b border-border pb-3">
        <LogoChoppBi className="size-9 shrink-0" />
        <span className="text-base font-bold tracking-tight">CHOPP BI</span>
      </header>

      <div className="mt-5 space-y-1">
        <h1 className="text-[28px]/[34px] font-[650] tracking-tight">{encerrada ? "Retrospectiva da festa" : "Entrar na festa"}</h1>
        {!encerrada && <p className="text-muted-foreground">Use seu nome e equipe. Seu acesso fica salvo neste aparelho.</p>}
      </div>

      {token === undefined || (token && !verificado) ? (
        <div role="status" className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner aria-hidden="true" /> Verificando cadastro…
        </div>
      ) : encerrada ? (
        <div className="mt-5"><AvisoRetrospectiva /></div>
      ) : semConvite ? (
        <Alert className="mt-6 rounded-lg p-3">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>{conviteInvalido ? "Convite inválido ou expirado" : "Acesso pelo convite da festa"}</AlertTitle>
          <AlertDescription>Abra o link enviado pela organização ou escaneie o QR Code no telão.</AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={enviar} noValidate className="mt-5 space-y-3" aria-busy={enviando}>
          {cadastroInvalido && (
            <Alert className="rounded-lg p-3">
              <CircleAlert />
              <AlertDescription>Seu cadastro anterior está indisponível. Faça um novo cadastro para entrar.</AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            <Field data-invalid={erroNome} className="gap-2">
              <FieldLabel htmlFor="nome">Seu nome</FieldLabel>
              <Input
                id="nome"
                value={nome}
                onChange={(evento) => setNome(evento.target.value)}
                autoComplete="given-name"
                maxLength={40}
                required
                aria-invalid={erroNome || undefined}
                aria-describedby={erroNome ? "nome-erro" : undefined}
                placeholder="Como o pessoal te chama"
                className="h-12 bg-card px-3 text-base md:text-base"
              />
              {erroNome && <FieldError id="nome-erro" className="text-error">Informe pelo menos 2 caracteres.</FieldError>}
            </Field>

            <Field data-invalid={erroArea} className="gap-2">
              <FieldLabel htmlFor="area">Área ou time</FieldLabel>
              <SeletorEquipe id="area" valor={area} aoMudar={setArea} invalido={erroArea} descricao={erroArea ? "area-erro" : undefined} />
              {erroArea && (
                <FieldError id="area-erro" className="text-error">Escolha sua equipe.</FieldError>
              )}
            </Field>
          </div>

          <button
            type="button"
            onClick={() => setCameraAberta(true)}
            className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left outline-none hover:border-cerveja focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-cerveja bg-areia text-tinta">
              {fotoPerfil ? (
                // Prévia local (blob:), o next/image não se aplica.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotoPerfil.previa} alt="" className="size-full object-cover" />
              ) : (
                <Camera className="size-6" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1 space-y-0.5">
              <span className="block text-sm font-semibold">
                Foto do perfil <span className="font-normal text-muted-foreground">(opcional)</span>
              </span>
              <span className="block text-sm leading-5 text-muted-foreground">Vira o seu ícone no ranking e no feed.</span>
              <span className="block text-sm font-semibold text-primary">{fotoPerfil ? "Trocar foto" : "Tirar foto"}</span>
            </span>
          </button>

          <label htmlFor="aceite" className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-3 focus-within:border-ring">
            <Checkbox id="aceite" checked={aceito} onCheckedChange={setAceito} className="mt-0.5 size-5 shrink-0 rounded-sm" aria-labelledby="aceite-titulo" aria-describedby="aceite-aviso" />
            <span className="space-y-1">
              <span id="aceite-titulo" className="block text-sm font-semibold">Aceito os combinados da festa</span>
              <span id="aceite-aviso" className="block space-y-2 text-sm leading-5 text-muted-foreground">
                <span className="block">Autorizo a exibição do meu nome e das minhas selfies no painel, no feed e na linha do tempo. Autorizo também o compartilhamento das minhas fotos nos grupos da empresa em um especial sobre a confraternização.</span>
                <span className="block">Se eu beber, me comprometo a beber com moderação. Sei que o ranking é uma brincadeira e que o importante é se divertir.</span>
                <span className="block">Os registros da festa serão apagados do app após o evento.</span>
              </span>
            </span>
          </label>

          {erro && <Alert variant="destructive" className="p-3"><CircleAlert /><AlertDescription>{erro}</AlertDescription></Alert>}

          <Button type="submit" size="action" disabled={enviando || !aceito} className="w-full">
            {enviando ? <><Spinner aria-hidden="true" /> Registrando…</> : <>Registrar <ArrowRight className="size-5" aria-hidden="true" /></>}
          </Button>
        </form>
      )}

      <footer className="mt-6 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
        <p>Beba com moderação. Se for dirigir, chame um carro.</p>
        <Creditos />
        <Link href="/admin" className="inline-flex min-h-11 items-center underline underline-offset-4">Acesso da organização</Link>
      </footer>
    </main>
    {cameraAberta && (
      <CameraAvatar
        aoFechar={() => setCameraAberta(false)}
        aoConfirmar={(foto) => {
          if (fotoPerfil) URL.revokeObjectURL(fotoPerfil.previa);
          setFotoPerfil(foto);
          setCameraAberta(false);
        }}
      />
    )}

    </>
  );
}

export default function Cadastro() {
  return (
    <Suspense>
      <CadastroConteudo />
    </Suspense>
  );
}
