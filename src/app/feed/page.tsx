"use client";

import { ArrowUp, Camera, CircleAlert, MessageSquare, Send } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { BarraInferior } from "@/components/BarraInferior";
import { IconeCopos, LogoChoppBi } from "@/components/IconesChopp";
import { IconeReacao } from "@/components/IconesReacoes";
import { NavegacaoEvento } from "@/components/NavegacaoEvento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { hora, lerResposta, lerToken, num, useToken } from "@/lib/cliente";
import { REACOES } from "@/lib/reacoes";
import type { FeedDados, ItemFeed } from "@/lib/stats";
import type { AlvoReacao, TipoReacao } from "@/lib/types";
import { cn } from "@/lib/utils";

const ATUALIZAR_MS = 5000;
type FiltroFeed = "tudo" | "fotos" | "mensagens";

export default function FeedPage() {
  const [dados, setDados] = useState<FeedDados | null>(null);
  const [pendentes, setPendentes] = useState<FeedDados | null>(null);
  const [offline, setOffline] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [filtro, setFiltro] = useState<FiltroFeed>("tudo");
  const [texto, setTexto] = useState("");
  const [enviandoMsg, setEnviandoMsg] = useState(false);
  const [erroAcao, setErroAcao] = useState("");
  const [popId, setPopId] = useState<string | null>(null);
  const envioRef = useRef(false);
  const dadosRef = useRef<FeedDados | null>(null);
  const token = useToken();

  useEffect(() => {
    dadosRef.current = dados;
  }, [dados]);

  const carregar = useCallback(async (signal?: AbortSignal) => {
    const tokenAtual = lerToken();
    const resposta = await fetch("/api/feed", {
      cache: "no-store",
      headers: tokenAtual ? { "x-token": tokenAtual } : undefined,
      signal,
    });
    return lerResposta<FeedDados>(resposta);
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function buscar() {
      try {
        const feed = await carregar(controle.signal);
        if (!controle.signal.aborted) {
          const atual = dadosRef.current;
          const rolado = typeof window !== "undefined" && window.scrollY > 220;
          const mudouTopo =
            atual &&
            (feed.itens[0]?.id !== atual.itens[0]?.id || feed.itens.length > atual.itens.length);
          if (rolado && mudouTopo) {
            setPendentes(feed);
          } else {
            setDados(feed);
            setPendentes(null);
          }
          setOffline(false);
        }
      } catch {
        if (!controle.signal.aborted) setOffline(true);
      } finally {
        if (!controle.signal.aborted) timer = setTimeout(buscar, ATUALIZAR_MS);
      }
    }
    void buscar();
    return () => {
      controle.abort();
      clearTimeout(timer);
    };
  }, [carregar, tentativa, token]);

  function verNovos() {
    if (!pendentes) return;
    setDados(pendentes);
    setPendentes(null);
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduzido ? "auto" : "smooth" });
  }

  async function enviarMensagem(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const tokenAtual = lerToken();
    if (!tokenAtual || envioRef.current) return;
    const limpa = texto.trim();
    if (!limpa) return;

    envioRef.current = true;
    setEnviandoMsg(true);
    setErroAcao("");
    try {
      const resposta = await fetch("/api/feed/mensagens", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-token": tokenAtual,
        },
        body: JSON.stringify({ texto: limpa }),
      });
      await lerResposta(resposta);
      setTexto("");
      const atualizado = await carregar();
      setDados(atualizado);
    } catch (erro) {
      setErroAcao(
        erro instanceof TypeError
          ? "Confira sua conexão para enviar a mensagem."
          : (erro as Error).message,
      );
    } finally {
      envioRef.current = false;
      setEnviandoMsg(false);
    }
  }

  async function enviarComentario(copoId: string, comentarioTexto: string) {
    const tokenAtual = lerToken();
    if (!tokenAtual) {
      setErroAcao("Cadastre-se primeiro para comentar no feed.");
      return false;
    }
    const resposta = await fetch("/api/feed/mensagens", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-token": tokenAtual,
      },
      body: JSON.stringify({ texto: comentarioTexto, copoId }),
    });
    await lerResposta(resposta);
    const atualizado = await carregar();
    setDados(atualizado);
    return true;
  }

  async function alternarReacao(alvoTipo: AlvoReacao, alvoId: string, emoji: TipoReacao) {
    const tokenAtual = lerToken();
    if (!tokenAtual) {
      setErroAcao("Cadastre-se primeiro para reagir com emoticons.");
      return;
    }

    setErroAcao("");
    const chavePop = `${alvoTipo}:${alvoId}:${emoji}`;
    setPopId(chavePop);
    setTimeout(() => setPopId((atual) => (atual === chavePop ? null : atual)), 320);

    const snapshot = dados;
    if (dados) {
      setDados({
        ...dados,
        itens: dados.itens.map((item) => {
          if (item.tipo !== alvoTipo || item.id !== alvoId) return item;
          const jaAtivo = item.minhasReacoes.includes(emoji);
          const contagens = {
            ...item.contagens,
            [emoji]: Math.max(0, item.contagens[emoji] + (jaAtivo ? -1 : 1)),
          };
          const minhasReacoes = jaAtivo
            ? item.minhasReacoes.filter((e) => e !== emoji)
            : [...item.minhasReacoes, emoji];
          return { ...item, contagens, minhasReacoes };
        }),
      });
    }

    try {
      const resposta = await fetch("/api/feed/reacoes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-token": tokenAtual,
        },
        body: JSON.stringify({ alvoTipo, alvoId, emoji }),
      });
      const resultado = await lerResposta<{
        ativo: boolean;
        contagens: Record<TipoReacao, number>;
        minhasReacoes: TipoReacao[];
      }>(resposta);
      setDados((atual) =>
        atual
          ? {
              ...atual,
              itens: atual.itens.map((item) =>
                item.tipo === alvoTipo && item.id === alvoId
                  ? {
                      ...item,
                      contagens: resultado.contagens,
                      minhasReacoes: resultado.minhasReacoes,
                    }
                  : item,
              ),
            }
          : atual,
      );
    } catch (erro) {
      if (snapshot) setDados(snapshot);
      setErroAcao(
        erro instanceof TypeError
          ? "Não foi possível registrar sua reação agora."
          : (erro as Error).message,
      );
    }
  }

  const itensFiltrados = dados
    ? dados.itens.filter((item) => {
        if (filtro === "fotos") return item.tipo === "copo" && !!item.foto;
        if (filtro === "mensagens") return item.tipo === "mensagem";
        return true;
      })
    : [];

  return (
    <main className="mx-auto w-full max-w-[820px] space-y-4 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <LogoChoppBi className="size-10 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[clamp(1.25rem,4vw,1.65rem)] leading-tight font-bold tracking-tight">
              Feed da festa
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 text-xs leading-5 text-muted-foreground sm:text-sm">
              <span
                role="status"
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  offline ? "text-error" : dados && "text-success",
                )}
              >
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                {offline ? "Reconectando" : dados ? "Ao vivo" : "Conectando"}
              </span>
              {dados && (
                <time className="tabular-nums" dateTime={dados.agora}>
                  Atualizado às {hora(dados.agora)}
                </time>
              )}
            </div>
          </div>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <NavegacaoEvento atual="feed" />
          {token && (
            <Link href="/copo" className={buttonVariants({ size: "touch" })}>
              <Camera className="size-4" aria-hidden="true" /> Registrar copo
            </Link>
          )}
        </div>
      </header>

      {/* Composer compacto de 1 linha */}
      {token ? (
        <Card className="border border-border ring-0 [--card-spacing:--spacing(2.5)]">
          <CardContent>
            <form
              onSubmit={enviarMensagem}
              aria-label="Enviar mensagem no feed"
              className="space-y-1.5"
              aria-busy={enviandoMsg}
            >
              <div className="flex items-center gap-2">
                <Input
                  id="mensagem-feed"
                  aria-label="Mande um recado para a festa"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  maxLength={240}
                  placeholder="Mande um recado para a festa…"
                  className="h-11 flex-1 bg-background px-3 text-base md:text-base"
                />
                <Button
                  type="submit"
                  size="touch"
                  aria-label="Enviar"
                  disabled={enviandoMsg || !texto.trim()}
                  className="shrink-0"
                >
                  {enviandoMsg ? <Spinner aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
                  <span className="hidden sm:inline">Enviar</span>
                </Button>
              </div>
              {texto.length > 180 && (
                <p className="text-right text-xs text-muted-foreground tabular-nums">
                  {texto.length}/240
                </p>
              )}
            </form>
          </CardContent>
        </Card>
      ) : (
        token === null && (
          <Card className="border border-border ring-0 [--card-spacing:--spacing(3)]">
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Entre com seu nome e área para mandar mensagens, reagir com emoticons e postar selfies.
              </p>
              <Link href="/?destino=/feed" className={buttonVariants({ size: "touch" })}>
                Fazer cadastro
              </Link>
            </CardContent>
          </Card>
        )
      )}

      {erroAcao && (
        <Alert variant="destructive" className="p-3">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>{erroAcao}</AlertDescription>
        </Alert>
      )}

      {/* Filtros */}
      {dados && (
        <div
          role="group"
          aria-label="Filtrar feed"
          className="segmented-track flex w-full flex-nowrap bg-card/90 sm:w-fit"
        >
          <button
            type="button"
            aria-pressed={filtro === "tudo"}
            onClick={() => setFiltro("tudo")}
            className="segmented-item min-h-11 flex-auto px-2.5 text-[13px] tabular-nums text-muted-foreground hover:text-foreground aria-pressed:text-[#0b0d12] forced-colors:aria-pressed:text-[HighlightText] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring min-[360px]:px-3.5 sm:flex-none sm:px-4 sm:text-sm"
          >
            Tudo
          </button>
          <button
            type="button"
            aria-pressed={filtro === "fotos"}
            onClick={() => setFiltro("fotos")}
            className="segmented-item min-h-11 flex-auto px-2.5 text-[13px] tabular-nums text-muted-foreground hover:text-foreground aria-pressed:text-[#0b0d12] forced-colors:aria-pressed:text-[HighlightText] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring min-[360px]:px-3.5 sm:flex-none sm:px-4 sm:text-sm"
          >
            Fotos ({num(dados.totalFotos)})
          </button>
          <button
            type="button"
            aria-pressed={filtro === "mensagens"}
            onClick={() => setFiltro("mensagens")}
            className="segmented-item min-h-11 flex-auto px-2.5 text-[13px] tabular-nums text-muted-foreground hover:text-foreground aria-pressed:text-[#0b0d12] forced-colors:aria-pressed:text-[HighlightText] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring min-[360px]:px-3.5 sm:flex-none sm:px-4 sm:text-sm"
          >
            Mensagens ({num(dados.totalMensagens)})
          </button>
        </div>
      )}

      {/* Lista do Feed */}
      {dados ? (
        itensFiltrados.length ? (
          <ul className="space-y-3.5">
            {itensFiltrados.map((item) => (
              <li key={`${item.tipo}-${item.id}`}>
                <CardItemFeed
                  item={item}
                  podeInteragir={Boolean(token)}
                  popId={popId}
                  aoReagir={alternarReacao}
                  aoComentar={enviarComentario}
                />
              </li>
            ))}
          </ul>
        ) : (
          <Empty className="min-h-56 border border-border bg-card">
            <EmptyHeader>
              <h2 className="text-lg font-semibold">Nada por aqui ainda</h2>
              <EmptyDescription>
                {filtro === "fotos"
                  ? "As selfies da festa aparecem aqui assim que alguém registrar um copo."
                  : filtro === "mensagens"
                    ? "Nenhuma mensagem enviada ainda. Mande o primeiro recado acima!"
                    : "Registre o primeiro copo ou mande uma mensagem para abrir o feed."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
      ) : offline ? (
        <Alert variant="destructive" className="p-4">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>Não foi possível carregar o feed</AlertTitle>
          <AlertDescription>Confira sua conexão e tente novamente.</AlertDescription>
          <Button
            type="button"
            size="touch"
            variant="secondary"
            className="col-start-2 mt-2 justify-self-start"
            onClick={() => setTentativa((n) => n + 1)}
          >
            Tentar novamente
          </Button>
        </Alert>
      ) : (
        <div role="status" aria-label="Carregando feed" className="space-y-3">
          <Skeleton className="h-32 motion-reduce:animate-none" />
          <Skeleton className="h-44 motion-reduce:animate-none" />
        </div>
      )}

      {pendentes && (
        <div className="fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-4 lg:bottom-6">
          <Button
            type="button"
            size="touch"
            onClick={verNovos}
            className="rounded-full shadow-lg"
          >
            <ArrowUp className="size-4" aria-hidden="true" /> Novos registros
          </Button>
        </div>
      )}

      <BarraInferior atual="feed" />
    </main>
  );
}

function CardItemFeed({
  item,
  podeInteragir,
  popId,
  aoReagir,
  aoComentar,
}: {
  item: ItemFeed;
  podeInteragir: boolean;
  popId: string | null;
  aoReagir: (alvoTipo: AlvoReacao, alvoId: string, emoji: TipoReacao) => Promise<void>;
  aoComentar: (copoId: string, texto: string) => Promise<boolean>;
}) {
  const [comentando, setComentando] = useState(false);
  const [comentario, setComentario] = useState("");
  const [enviandoComent, setEnviandoComent] = useState(false);
  const [erroComent, setErroComent] = useState("");

  async function enviarComent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (item.tipo !== "copo" || enviandoComent) return;
    const limpo = comentario.trim();
    if (!limpo) return;
    setEnviandoComent(true);
    setErroComent("");
    try {
      const ok = await aoComentar(item.id, limpo);
      if (ok) {
        setComentario("");
        setComentando(false);
      }
    } catch (erro) {
      setErroComent(
        erro instanceof TypeError ? "Confira sua conexão para comentar." : (erro as Error).message,
      );
    } finally {
      setEnviandoComent(false);
    }
  }

  return (
    <Card
      className={cn(
        "min-w-0 gap-3 border border-border ring-0 [--card-spacing:--spacing(3.5)] sm:[--card-spacing:--spacing(4)]",
        item.tipo === "mensagem" && "border-l-2 border-l-primary/80",
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar aria-hidden="true" className="size-9 shrink-0">
            {item.avatar && <AvatarImage src={item.avatar} alt="" loading="lazy" />}
            <AvatarFallback className="bg-secondary text-xs font-semibold text-foreground">
              {item.nome
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase())
                .join("") || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="wrap-anywhere text-sm font-semibold leading-tight">{item.nome}</p>
            <p className="wrap-anywhere text-xs text-muted-foreground">{item.area}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground tabular-nums">
          <span
            className={cn(
              "rounded-md border px-2 py-0.5 font-medium",
              item.tipo === "copo"
                ? "border-primary/35 bg-primary/10 text-primary"
                : "border-border bg-secondary text-foreground",
            )}
          >
            {item.tipo === "copo" ? `Copo #${num(item.n)}` : "Recado"}
          </span>
          <time dateTime={item.criadoEm}>{hora(item.criadoEm)}</time>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {item.tipo === "copo" ? (
          <>
            {item.foto ? (
              <div className="mx-auto w-full max-w-sm">
                <Dialog>
                  <DialogTrigger
                    render={<button type="button" />}
                    aria-label={`Ampliar selfie de ${item.nome}, copo ${item.n}`}
                    className="block w-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <AspectRatio ratio={3 / 4} className="overflow-hidden rounded-xl border border-border bg-background">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.foto}
                        alt={item.legenda ? `${item.nome}: ${item.legenda}` : `Selfie de ${item.nome}, copo ${item.n}`}
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover"
                      />
                    </AspectRatio>
                  </DialogTrigger>
                  <DialogContent
                    closeLabel="Fechar foto"
                    className="gap-2 pt-12 data-open:duration-180 data-closed:duration-120 motion-reduce:animate-none sm:max-w-lg"
                  >
                    <DialogTitle>
                      {item.nome} · Copo #{num(item.n)}
                    </DialogTitle>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.foto}
                      alt={`Selfie de ${item.nome}`}
                      className="max-h-[68dvh] w-full rounded-md object-contain"
                    />
                    {item.legenda && <p className="text-sm text-foreground">{item.legenda}</p>}
                  </DialogContent>
                </Dialog>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-border/80 bg-background/60 px-3 py-2.5">
                <IconeCopos className="size-8 shrink-0" />
                <p className="text-sm text-muted-foreground">
                  Registrou o <strong className="font-semibold text-foreground">{num(item.n)}º copo</strong>.
                </p>
              </div>
            )}
            {item.legenda && (
              <p className="wrap-anywhere text-[15px] leading-relaxed text-foreground">
                {item.legenda}
              </p>
            )}
          </>
        ) : (
          <p className="wrap-anywhere text-[15px] leading-relaxed text-foreground">
            {item.texto}
          </p>
        )}

        {/* Emoticons customizados */}
        <BarraReacoes
          alvoTipo={item.tipo}
          alvoId={item.id}
          contagens={item.contagens}
          minhasReacoes={item.minhasReacoes}
          popId={popId}
          aoReagir={aoReagir}
        />

        {/* Comentários em copos */}
        {item.tipo === "copo" && (item.comentarios.length > 0 || podeInteragir) && (
          <div className="space-y-2 border-t border-border/70 pt-2.5">
            {item.comentarios.length > 0 && (
              <ul className="space-y-1.5">
                {item.comentarios.map((c) => (
                  <li key={c.id} className="rounded-lg bg-background/60 px-3 py-2 text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-foreground">{c.nome}</span>
                      <time dateTime={c.criadoEm} className="text-[11px] text-muted-foreground tabular-nums">
                        {hora(c.criadoEm)}
                      </time>
                    </div>
                    <p className="wrap-anywhere text-muted-foreground">{c.texto}</p>
                  </li>
                ))}
              </ul>
            )}

            {podeInteragir && (
              <div>
                <Button
                  type="button"
                  size="touch"
                  variant="ghost"
                  aria-expanded={comentando}
                  onClick={() => setComentando((v) => !v)}
                  className="-ml-2 h-11 px-2 text-xs text-muted-foreground"
                >
                  <MessageSquare className="size-4" aria-hidden="true" />
                  {comentando ? "Fechar comentário" : "Comentar"}
                </Button>

                {comentando && (
                  <form onSubmit={enviarComent} className="mt-2 space-y-2">
                    <div className="flex gap-2">
                      <Input
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value)}
                        maxLength={240}
                        aria-label={`Comentar no copo de ${item.nome}`}
                        placeholder="Escreva um comentário…"
                        className="h-11 flex-1 bg-background px-3 text-base md:text-base"
                      />
                      <Button
                        type="submit"
                        size="touch"
                        disabled={enviandoComent || !comentario.trim()}
                      >
                        {enviandoComent ? <Spinner aria-hidden="true" /> : "Enviar"}
                      </Button>
                    </div>
                    {erroComent && <p className="text-xs text-error">{erroComent}</p>}
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function BarraReacoes({
  alvoTipo,
  alvoId,
  contagens,
  minhasReacoes,
  popId,
  aoReagir,
}: {
  alvoTipo: AlvoReacao;
  alvoId: string;
  contagens: Record<TipoReacao, number>;
  minhasReacoes: TipoReacao[];
  popId: string | null;
  aoReagir: (alvoTipo: AlvoReacao, alvoId: string, emoji: TipoReacao) => Promise<void>;
}) {
  return (
    <div role="group" aria-label="Reações com emoticons" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {REACOES.map((r) => {
        const qtd = contagens[r.tipo] ?? 0;
        const ativo = minhasReacoes.includes(r.tipo);
        const animando = popId === `${alvoTipo}:${alvoId}:${r.tipo}`;
        return (
          <button
            key={r.tipo}
            type="button"
            title={r.label}
            aria-pressed={ativo}
            aria-label={`${r.label}: ${num(qtd)}`}
            onClick={() => void aoReagir(alvoTipo, alvoId, r.tipo)}
            className={cn(
              "group inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap touch-manipulation transition-[background-color,border-color,color,transform] duration-150 motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-10 sm:px-3",
              ativo
                ? "border-primary/80 bg-primary/20 text-[#fde68a] ring-1 ring-inset ring-primary/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]"
                : qtd > 0
                  ? "border-white/[0.14] bg-white/[0.07] text-foreground hover:border-white/[0.24] hover:bg-white/[0.11]"
                  : "border-white/[0.06] bg-white/[0.03] text-muted-foreground hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "inline-flex shrink-0 transition-opacity",
                !ativo && qtd === 0 && "opacity-90 group-hover:opacity-100",
                animando && "reacao-pop",
              )}
            >
              <IconeReacao tipo={r.tipo} className="size-5 sm:size-[22px]" />
            </span>
            <span
              className={cn(
                ativo
                  ? "text-[#fde68a] forced-colors:text-[HighlightText]"
                  : qtd > 0
                    ? "text-foreground"
                    : "text-muted-foreground group-hover:text-foreground",
              )}
            >
              {r.label}
            </span>
            {qtd > 0 && (
              <span
                className={cn(
                  "ml-0.5 rounded-full px-1.5 py-0.5 text-[11px] leading-none font-semibold tabular-nums",
                  ativo
                    ? "bg-primary/25 text-[#fde68a] forced-colors:bg-transparent forced-colors:text-[HighlightText]"
                    : "bg-white/[0.08] text-foreground",
                )}
              >
                {num(qtd)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
