"use client";

import { ArrowLeft, Camera, Check, CheckCircle2, CircleAlert, Clock, Flame, ImagePlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BotaoChopp, type EstadoBotaoChopp } from "@/components/BotaoChopp";
import { IconeTorneira } from "@/components/IconesChopp";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { comprimirFoto, esquecerToken, hora, lerResposta, lerToken, num } from "@/lib/cliente";
import { COOLDOWN_SEGUNDOS } from "@/lib/config";
import { cn } from "@/lib/utils";

type Eu = {
  participante: { id: string; nome: string; area: string };
  copos: number;
  posicao?: number | null;
  ultimoCopo: string | null;
};

type Registro = { copo: { criadoEm: string; foto: string | null }; total: number; posicao?: number };

const LEGENDAS_RAPIDAS = [
  "Trincando!",
  "Mais uma!",
  "Saúde!",
  "Domingou!",
  "Cadê o líder?",
] as const;

function prazoRegistro(ultimoCopo: string | null) {
  return ultimoCopo ? Date.parse(ultimoCopo) + COOLDOWN_SEGUNDOS * 1000 : 0;
}

export default function Copo() {
  const router = useRouter();
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const acaoPrincipal = useRef<HTMLButtonElement>(null);
  const tituloPrevia = useRef<HTMLHeadingElement>(null);
  const emAndamento = useRef(false);
  const tentativa = useRef<{ ultimoCopo: string | null; copos: number } | null>(null);
  const focarAcao = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [eu, setEu] = useState<Eu | null>(null);
  const [foto, setFoto] = useState<{ blob: Blob; url: string; largura: number; altura: number } | null>(null);
  const [estado, setEstado] = useState<"pronto" | "processando" | "enviando">("pronto");
  const [faseBotao, setFaseBotao] = useState<EstadoBotaoChopp>("idle");
  const [badgeBumped, setBadgeBumped] = useState(false);
  const [legenda, setLegenda] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [posicaoConfirmada, setPosicaoConfirmada] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [prazo, setPrazo] = useState(0);
  const [agora, setAgora] = useState(0);

  const limparTimers = useCallback(() => {
    for (const id of timers.current) clearTimeout(id);
    timers.current = [];
  }, []);

  const agendar = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.current = timers.current.filter((item) => item !== id);
      fn();
    }, ms);
    timers.current.push(id);
  }, []);

  useEffect(() => limparTimers, [limparTimers]);

  const voltarCadastro = useCallback((invalido: boolean) => {
    esquecerToken();
    router.replace(invalido ? "/?cadastro=invalido&destino=/copo" : "/?destino=/copo");
  }, [router]);

  const buscarEu = useCallback(async (signal?: AbortSignal): Promise<Eu | null> => {
    const token = lerToken();
    if (!token) {
      voltarCadastro(false);
      return null;
    }
    const resposta = await fetch("/api/eu", { headers: { "x-token": token }, cache: "no-store", signal });
    if (resposta.status === 404) {
      voltarCadastro(true);
      return null;
    }
    return lerResposta<Eu>(resposta);
  }, [voltarCadastro]);

  const carregar = useCallback(async (signal?: AbortSignal) => {
    setCarregando(true);
    setErro("");
    try {
      const dados = await buscarEu(signal);
      if (dados) {
        setEu(dados);
        setAgora(Date.now());
        setPrazo(prazoRegistro(dados.ultimoCopo));
      }
    } catch {
      if (!signal?.aborted) setErro("Não foi possível carregar seu cadastro. Confira a conexão e tente novamente.");
    } finally {
      if (!signal?.aborted) setCarregando(false);
    }
  }, [buscarEu]);

  useEffect(() => {
    const controle = new AbortController();
    void Promise.resolve().then(() => {
      if (!controle.signal.aborted) return carregar(controle.signal);
    });
    return () => controle.abort();
  }, [carregar]);

  useEffect(() => {
    if (!foto) return;
    return () => URL.revokeObjectURL(foto.url);
  }, [foto]);

  useEffect(() => {
    if (!prazo || prazo <= Date.now()) return;
    const atualizar = () => {
      const instante = Date.now();
      setAgora(instante);
      if (instante >= prazo) window.clearInterval(intervalo);
    };
    const intervalo = window.setInterval(atualizar, 250);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, [prazo]);

  useEffect(() => {
    if (estado !== "pronto" || !focarAcao.current) return;
    const destino = acaoPrincipal.current?.disabled ? tituloPrevia.current : acaoPrincipal.current;
    destino?.focus({ preventScroll: true });
    focarAcao.current = false;
  }, [estado, foto]);

  const espera = Math.max(0, Math.ceil((prazo - agora) / 1000));
  const ocupado = estado !== "pronto";

  async function escolher(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!arquivo || emAndamento.current) return;
    emAndamento.current = true;
    limparTimers();
    setFaseBotao("idle");
    setBadgeBumped(false);
    setErro("");
    setEstado("processando");
    try {
      const comprimida = await comprimirFoto(arquivo);
      setFoto({ ...comprimida, url: URL.createObjectURL(comprimida.blob) });
      setConfirmado(false);
      focarAcao.current = true;
    } catch {
      setErro("Não foi possível abrir a foto. Tire outra selfie ou escolha outra imagem.");
    } finally {
      emAndamento.current = false;
      setEstado("pronto");
    }
  }

  function confirmar(dados: Eu, posicao?: number | null) {
    setEu(dados);
    setAgora(Date.now());
    setPrazo(prazoRegistro(dados.ultimoCopo));
    setFoto(null);
    setLegenda("");
    setConfirmado(true);
    setPosicaoConfirmada(posicao ?? dados.posicao ?? null);
    focarAcao.current = true;
    limparTimers();
    setFaseBotao("done");
    setBadgeBumped(true);
    const reduzido = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    agendar(() => setBadgeBumped(false), reduzido ? 50 : 550);
    if (reduzido) {
      agendar(() => setFaseBotao("idle"), 900);
    } else {
      agendar(() => {
        setFaseBotao("draining");
        agendar(() => setFaseBotao("idle"), 780);
      }, 1250);
    }
  }

  async function registrar() {
    if (!eu || !foto || emAndamento.current || prazo > Date.now()) return;
    emAndamento.current = true;
    limparTimers();
    setErro("");
    setEstado("enviando");
    setFaseBotao("pouring");
    try {
      let dadosAtuais = eu;
      if (tentativa.current) {
        const dados = await buscarEu();
        if (!dados) {
          setFaseBotao("idle");
          return;
        }
        const anterior = tentativa.current;
        tentativa.current = null;
        const ultimoRegistro = dados.ultimoCopo ? Date.parse(dados.ultimoCopo) : 0;
        const registroAnterior = anterior.ultimoCopo ? Date.parse(anterior.ultimoCopo) : 0;
        if (ultimoRegistro > registroAnterior || dados.copos > anterior.copos) {
          confirmar(dados, dados.posicao ?? null);
          return;
        }
        dadosAtuais = dados;
      }

      const token = lerToken();
      if (!token) {
        setFaseBotao("idle");
        return voltarCadastro(false);
      }
      const formulario = new FormData();
      formulario.append("foto", foto.blob, "selfie.jpg");
      if (legenda.trim()) formulario.append("legenda", legenda.trim());
      tentativa.current = { ultimoCopo: dadosAtuais.ultimoCopo, copos: dadosAtuais.copos };
      const resposta = await fetch("/api/copos", { method: "POST", headers: { "x-token": token }, body: formulario });
      if (resposta.status === 401) {
        setFaseBotao("idle");
        return voltarCadastro(true);
      }
      if (resposta.status === 429) {
        tentativa.current = null;
        setFaseBotao("idle");
        const segundos = Number(resposta.headers.get("Retry-After")) || COOLDOWN_SEGUNDOS;
        const instante = Date.now();
        setAgora(instante);
        setPrazo(instante + segundos * 1000);
        setErro("Aguarde o tempo indicado para registrar outro copo. Sua foto foi mantida.");
        return;
      }
      if (resposta.status >= 400 && resposta.status < 500) tentativa.current = null;
      const { copo, total, posicao } = await lerResposta<Registro>(resposta);
      tentativa.current = null;
      confirmar(
        {
          ...dadosAtuais,
          copos: total,
          posicao: posicao ?? dadosAtuais.posicao,
          ultimoCopo: copo.criadoEm,
        },
        posicao,
      );
    } catch (falha) {
      setFaseBotao("idle");
      setErro(falha instanceof TypeError
        ? "A conexão falhou. Sua foto foi mantida. Tente novamente para verificar o registro."
        : `${(falha as Error).message} Sua foto foi mantida.`);
    } finally {
      emAndamento.current = false;
      setEstado("pronto");
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-[512px] flex-1 flex-col gap-5 px-4 pt-3 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pt-8">
      <header className="flex items-center justify-between gap-2 border-b border-border pb-2">
        <Link href="/dashboard" className={cn(buttonVariants({ size: "touch", variant: "ghost" }), "-ml-2 px-2")}>
          <ArrowLeft className="size-5" aria-hidden="true" /> Painel
        </Link>
        <Link href="/feed" className={cn(buttonVariants({ size: "touch", variant: "ghost" }), "-mr-2 px-2 text-muted-foreground")}>
          <Flame className="size-4" aria-hidden="true" /> Feed
        </Link>
      </header>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-[28px]/[34px] font-[650] tracking-tight">Registrar copo</h1>
          {eu && (
            <p className="wrap-anywhere text-muted-foreground">
              <span className="block font-medium text-foreground">{eu.participante.nome}</span>
              <span className="block text-sm">{eu.participante.area}</span>
            </p>
          )}
        </div>
        {eu && (
          <div className="max-w-full shrink-0 text-right">
            <p className="text-4xl/10 font-semibold tracking-tight tabular-nums">{num(eu.copos)}</p>
            <p className="text-sm text-muted-foreground">{eu.copos === 1 ? "copo" : "copos"}</p>
          </div>
        )}
      </div>

      {carregando && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner aria-hidden="true" /> Carregando cadastro…
        </p>
      )}

      {eu && (
        <>
          <input ref={camera} type="file" accept="image/*" capture="user" tabIndex={-1} className="sr-only" onChange={escolher} />
          <input ref={galeria} type="file" accept="image/*" tabIndex={-1} className="sr-only" onChange={escolher} />

          <div role="status" aria-atomic="true" className={confirmado ? "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150" : "absolute"}>
            {confirmado && (
              <Alert role="presentation" className="rounded-xl border-success/30 p-4">
                <CheckCircle2 className="size-5 text-success" aria-hidden="true" />
                <AlertTitle>Copo registrado</AlertTitle>
                <AlertDescription className="space-y-3">
                  <span className="block">
                    {num(eu.copos)} {eu.copos === 1 ? "copo registrado" : "copos registrados"} no total
                    {posicaoConfirmada ? ` · ${num(posicaoConfirmada)}º no ranking.` : "."}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <Link href="/feed" className={cn(buttonVariants({ size: "sm", variant: "secondary" }), "h-10 px-3")}>
                      Ver no feed
                    </Link>
                    <Link href="/dashboard" className={cn(buttonVariants({ size: "sm", variant: "outline" }), "h-10 px-3")}>
                      Ver painel
                    </Link>
                  </span>
                </AlertDescription>
              </Alert>
            )}
          </div>

          {foto ? (
            <section aria-labelledby="preview" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <h2 ref={tituloPrevia} id="preview" tabIndex={-1} className="text-lg leading-6 font-semibold">
                  Prévia da selfie
                </h2>
                <Button type="button" variant="ghost" size="touch" disabled={ocupado} onClick={() => camera.current?.click()}>
                  Tirar outra foto
                </Button>
              </div>
              <div className="flex items-center justify-center rounded-xl border border-border bg-card p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={foto.url} width={foto.largura} height={foto.altura} alt="Prévia da sua selfie" className="h-auto max-h-[36dvh] max-w-full rounded-md object-contain" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="legenda-copo">Legenda para o feed (opcional)</Label>
                <Input
                  id="legenda-copo"
                  value={legenda}
                  onChange={(e) => setLegenda(e.target.value)}
                  maxLength={140}
                  disabled={ocupado}
                  placeholder="Ex.: Primeira gelada do dia!"
                  className="h-11 bg-card px-3 text-base md:text-base"
                />
                <div role="group" aria-label="Sugestões rápidas de legenda" className="flex flex-wrap gap-2">
                  {LEGENDAS_RAPIDAS.map((sugestao) => {
                    const selecionada = legenda === sugestao;
                    return (
                      <button
                        key={sugestao}
                        type="button"
                        disabled={ocupado}
                        aria-pressed={selecionada}
                        onClick={() => setLegenda((atual) => (atual === sugestao ? "" : sugestao))}
                        className={cn(
                          "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium touch-manipulation transition-[background-color,border-color,color,transform] duration-150 motion-safe:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          selecionada
                            ? "border-transparent bg-[#eef1f7] text-[#0b0d12] shadow-sm forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                            : "border-white/[0.10] bg-white/[0.04] text-muted-foreground hover:border-white/[0.22] hover:bg-white/[0.08] hover:text-foreground",
                        )}
                      >
                        {selecionada && (
                          <Check className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                        )}
                        {sugestao}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="text-sm text-muted-foreground">A selfie será enviada ao registrar o copo.</p>
            </section>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={ocupado}
                onClick={() => camera.current?.click()}
                className="flex w-full flex-col items-center gap-3 rounded-xl border border-dashed border-primary/45 bg-card px-4 py-8 text-center touch-manipulation transition-colors hover:border-primary hover:bg-card/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <span className="grid size-16 place-items-center rounded-2xl border border-primary/30 bg-background">
                  <IconeTorneira className="size-12" />
                </span>
                <span className="space-y-1">
                  <span className="block text-lg leading-6 font-semibold text-foreground">Toque para tirar selfie</span>
                  <span className="block text-sm text-muted-foreground">Abra a câmera frontal e registre seu copo.</span>
                </span>
              </button>
              <div className="flex justify-center">
                <Button type="button" size="touch" variant="ghost" disabled={ocupado} onClick={() => galeria.current?.click()} className="text-muted-foreground">
                  <ImagePlus className="size-4" aria-hidden="true" /> Escolher da galeria
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {erro && (
        <div className="space-y-2">
          <Alert variant="destructive" className="rounded-xl p-3">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
          {!eu && (
            <Button type="button" size="touch" variant="secondary" onClick={() => void carregar()}>
              Tentar novamente
            </Button>
          )}
        </div>
      )}

      {eu && (
        <>
          {eu.ultimoCopo && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
              <Clock className="size-4" aria-hidden="true" /> Último copo às {hora(eu.ultimoCopo)}
            </p>
          )}

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)] lg:inset-x-auto lg:left-1/2 lg:w-full lg:max-w-[512px] lg:-translate-x-1/2 lg:rounded-t-xl lg:border-x">
            <div className="mx-auto max-w-[512px] space-y-2 px-4 py-3">
              {espera > 0 && (
                <p id="espera-registro" className="text-center text-sm text-muted-foreground tabular-nums">
                  Próximo registro em {espera} s
                </p>
              )}
              <BotaoChopp
                ref={acaoPrincipal}
                estado={faseBotao}
                pronto={Boolean(foto)}
                badge={num(eu.copos)}
                badgeBumped={badgeBumped}
                disabled={ocupado || faseBotao === "pouring" || faseBotao === "done" || (!!foto && espera > 0)}
                aria-describedby={espera > 0 ? "espera-registro" : undefined}
                onClick={foto ? registrar : () => camera.current?.click()}
                icone={ocupado ? <Spinner aria-hidden="true" /> : <Camera className="size-5" aria-hidden="true" />}
                rotulo={
                  estado === "processando"
                    ? "Preparando foto…"
                    : faseBotao === "pouring" || estado === "enviando"
                      ? "Registrando…"
                      : faseBotao === "done"
                        ? "Copo registrado +1"
                        : foto
                          ? "Registrar copo"
                          : "Tirar selfie"
                }
              />
            </div>
          </div>
        </>
      )}
    </main>
  );
}
