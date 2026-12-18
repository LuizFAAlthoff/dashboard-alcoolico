"use client";

import { ArrowRight, Check, CircleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { LogoChoppBi } from "@/components/IconesChopp";
import { Creditos } from "@/components/Creditos";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { esquecerToken, idEnvio, lerResposta, salvarToken, useToken } from "@/lib/cliente";
import { cn } from "@/lib/utils";

const normalizar = (valor: string) => valor.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function destinoSeguro(bruto: string | null) {
  if (bruto && ["/dashboard", "/copo", "/feed", "/linha-do-tempo", "/perfil"].includes(bruto)) return bruto;
  return "/dashboard";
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
  const [areas, setAreas] = useState<string[]>([]);
  const [aceito, setAceito] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [validar, setValidar] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [conflito, setConflito] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [semConvite, setSemConvite] = useState(false);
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
      .then(async (resposta) => {
        if (resposta.status === 403) setSemConvite(true);
        else setAreas(await lerResposta<string[]>(resposta));
      })
      .catch(() => {});
    return () => controle.abort();
  }, []);

  const areaDigitada = area.trim();
  const busca = normalizar(areaDigitada);
  const sugestoes = areas.filter((opcao) => normalizar(opcao).includes(busca));
  const novaArea = areaDigitada.length >= 2 && !sugestoes.some((opcao) => normalizar(opcao) === busca);
  if (novaArea) sugestoes.push(areaDigitada);

  const erroNome = validar && nome.trim().length < 2;
  const erroArea = validar && areaDigitada.length < 2;

  function mudarModo(recuperar: boolean) {
    setRecuperando(recuperar);
    setConflito(false);
    setCodigo("");
    setErro("");
    setValidar(false);
  }

  async function enviarCadastro() {
    if (envio.current || (recuperando ? !codigo.trim() : !aceito)) return;
    setValidar(true);
    setErro("");

    if (nome.trim().length < 2 || areaDigitada.length < 2) {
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
          ...(recuperando && { acao: "recuperar", codigo: codigo.trim() }),
        }),
      });

      if (resposta.status === 409) {
        const dadosConflito = (await resposta.json().catch(() => null)) as {
          conflito?: boolean;
          erro?: string;
        } | null;
        setConflito(Boolean(dadosConflito?.conflito));
        if (dadosConflito?.conflito) setRecuperando(true);
        envio.current = false;
        setEnviando(false);
        if (recuperando || !dadosConflito?.conflito) setErro(dadosConflito?.erro ?? "Tente entrar novamente.");
        return;
      }

      const dados = await lerResposta<{ token: string }>(resposta);
      salvarToken(dados.token);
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
    <main className="mx-auto flex w-full max-w-[512px] flex-1 flex-col px-4 pt-6 pb-8 sm:pt-12">
      <header className="flex items-center gap-3 border-b border-border pb-5">
        <LogoChoppBi className="size-11 shrink-0" />
        <div className="min-w-0">
          <span className="block text-base font-bold tracking-tight">CHOPP BI</span>
          <span className="block text-xs text-muted-foreground">Business Intelligence aplicado à confraternização</span>
        </div>
      </header>

      <div className="mt-7 space-y-2">
        <h1 className="text-[28px]/[34px] font-[650] tracking-tight">
          {recuperando ? "Recuperar perfil" : "Cadastro na festa"}
        </h1>
        <p className="text-muted-foreground">
          {recuperando ? "Informe o nome, a equipe e o código do seu perfil." : "Entre uma vez só. Seu acesso fica salvo no celular."}
        </p>
      </div>

      {token === undefined || (token && !verificado) ? (
        <div role="status" className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner aria-hidden="true" /> Verificando cadastro…
        </div>
      ) : semConvite ? (
        <Alert className="mt-6 rounded-lg p-3">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>{conviteInvalido ? "Convite inválido ou expirado" : "Acesso pelo convite da festa"}</AlertTitle>
          <AlertDescription>Abra o link enviado pela organização ou escaneie o QR Code no telão.</AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={enviar} noValidate className="mt-6 space-y-6" aria-busy={enviando}>
          <Button type="button" variant="outline" size="touch" className="w-full" disabled={enviando}
            onClick={() => mudarModo(!recuperando)}>
            {recuperando ? "Voltar ao cadastro" : "Já tenho cadastro"}
          </Button>
          {cadastroInvalido && (
            <Alert className="rounded-lg p-3">
              <CircleAlert />
              <AlertDescription>Recupere seu perfil ou faça um novo cadastro neste aparelho.</AlertDescription>
            </Alert>
          )}

          <div className="space-y-4">
            <Field data-invalid={erroNome} className="gap-2">
              <FieldLabel htmlFor="nome">Seu nome</FieldLabel>
              <Input
                id="nome"
                value={nome}
                onChange={(evento) => {
                  setNome(evento.target.value);
                  setConflito(false);
                }}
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
              {areas.length > 0 && (
                <div role="group" aria-label="Áreas já cadastradas" className="flex flex-wrap gap-1.5 pb-1">
                  {areas.slice(0, 8).map((opcao) => {
                    const selecionada = normalizar(areaDigitada) === normalizar(opcao);
                    return (
                      <button
                        key={opcao}
                        type="button"
                        aria-pressed={selecionada}
                        onClick={() => {
                          setArea(opcao);
                          setConflito(false);
                        }}
                        className={cn(
                          "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium touch-manipulation transition-[background-color,border-color,color,transform] duration-150 motion-safe:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          selecionada
                            ? "border-transparent bg-[#eef1f7] text-[#0b0d12] shadow-sm forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                            : "border-white/[0.10] bg-white/[0.04] text-muted-foreground hover:border-white/[0.22] hover:bg-white/[0.08] hover:text-foreground",
                        )}
                      >
                        {selecionada && (
                          <Check className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                        )}
                        {opcao}
                      </button>
                    );
                  })}
                </div>
              )}
              <Combobox<string>
                items={sugestoes}
                filter={null}
                inputValue={area}
                onInputValueChange={(val) => {
                  setArea(val);
                  setConflito(false);
                }}
                onValueChange={(selecao) => {
                  if (selecao) {
                    setArea(selecao);
                    setConflito(false);
                  }
                }}
              >
                <ComboboxInput
                  id="area"
                  placeholder="Ou digite sua área/time"
                  showTrigger={false}
                  maxLength={40}
                  aria-required="true"
                  aria-invalid={erroArea || undefined}
                  aria-describedby={erroArea ? "area-erro" : "area-ajuda"}
                  className="h-12 w-full bg-card [&_input]:px-3 [&_input]:text-base"
                />
                <ComboboxContent className="min-w-(--anchor-width) duration-150 ease-out motion-reduce:animate-none">
                  <ComboboxList>
                    {(opcao: string) => (
                      <ComboboxItem key={opcao} value={opcao} className="min-h-11 whitespace-normal wrap-anywhere">
                        {novaArea && opcao === areaDigitada ? `Usar “${opcao}”` : opcao}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
              {erroArea ? (
                <FieldError id="area-erro" className="text-error">Informe pelo menos 2 caracteres.</FieldError>
              ) : (
                <FieldDescription id="area-ajuda">Toque em uma área acima ou digite outra nova.</FieldDescription>
              )}
            </Field>
          </div>

          {recuperando ? (
            <div className="space-y-3">
              {conflito && !erro && <p role="status" className="text-sm font-semibold">Cadastro já encontrado</p>}
              <Field className="gap-2">
                <FieldLabel htmlFor="codigo-recuperacao">Código de recuperação</FieldLabel>
                <Input id="codigo-recuperacao" value={codigo} onChange={(e) => setCodigo(e.target.value)}
                  maxLength={48} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                  aria-describedby="codigo-ajuda" required className="h-12 bg-card px-3 text-base md:text-base" />
                <FieldDescription id="codigo-ajuda">No aparelho em que você já entrou, abra Meu perfil → Código de recuperação.</FieldDescription>
              </Field>
            </div>
          ) : (
            <label htmlFor="aceite" className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4 focus-within:border-ring">
              <Checkbox id="aceite" checked={aceito} onCheckedChange={setAceito} className="mt-0.5 size-5 rounded-sm" aria-labelledby="aceite-titulo" aria-describedby="foto-aviso" />
              <span className="space-y-1">
                <span id="aceite-titulo" className="block text-sm font-semibold">Aceito a exibição das minhas fotos</span>
                <span id="foto-aviso" className="block text-sm leading-5 text-muted-foreground">
                  Seu nome e suas selfies aparecem no painel, no feed e na evolução. Os dados serão apagados após a festa.
                </span>
              </span>
            </label>
          )}

          {erro && <Alert variant="destructive" className="p-3"><CircleAlert /><AlertDescription>{erro}</AlertDescription></Alert>}

          <Button type="submit" size="action" disabled={enviando || (recuperando ? !codigo.trim() : !aceito)} className="w-full">
            {enviando ? <><Spinner aria-hidden="true" /> Entrando…</> : <>{recuperando ? "Recuperar meu perfil" : "Entrar na dinâmica"} <ArrowRight className="size-5" aria-hidden="true" /></>}
          </Button>
        </form>
      )}

      <footer className="mt-6 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
        <p>Beba com moderação. Se for dirigir, chame um carro.</p>
        <Creditos />
        <Link href="/admin" className="inline-flex min-h-11 items-center underline underline-offset-4">Acesso da organização</Link>
      </footer>
    </main>
  );
}

export default function Cadastro() {
  return (
    <Suspense>
      <CadastroConteudo />
    </Suspense>
  );
}
