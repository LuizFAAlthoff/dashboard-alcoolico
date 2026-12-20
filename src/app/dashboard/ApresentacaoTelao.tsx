"use client";

import { BarChart3, Camera, ChevronLeft, ChevronRight, Images, Maximize, Minimize2, Pause, Play, QrCode } from "lucide-react";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { IconeReacao } from "@/components/IconesReacoes";
import { LogoChoppBi } from "@/components/IconesChopp";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { lerResposta, num } from "@/lib/cliente";
import { REACOES } from "@/lib/reacoes";
import type { FeedDados, ItemFeed } from "@/lib/stats";
import { cn } from "@/lib/utils";

const CENAS = [
  { id: "painel", titulo: "Painel", icone: BarChart3, duracao: 30_000 },
  { id: "qr", titulo: "QR Code", icone: QrCode, duracao: 12_000 },
  { id: "destaque", titulo: "Foto em destaque", icone: Camera, duracao: 10_000 },
  { id: "fotos", titulo: "Fotos do feed", icone: Images, duracao: 24_000 },
] as const;

const DURACAO_FOTO = 6_000;
const ATUALIZAR_FOTOS = 8_000;
const ROTA_QR = "/api/evento/qr";

function useRotacao(ativa: boolean, duracao: number, avancar: () => void) {
  const aoAvancar = useEffectEvent(avancar);
  useEffect(() => {
    if (!ativa) return;
    let timer: ReturnType<typeof setInterval>;
    function agendar() {
      clearInterval(timer);
      if (!document.hidden) timer = setInterval(() => aoAvancar(), duracao);
    }
    document.addEventListener("visibilitychange", agendar);
    agendar();
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", agendar);
    };
  }, [ativa, duracao]);
}

export function ApresentacaoTelao({ children, pronto, offline, sair, telaCheia }: {
  children: ReactNode;
  pronto: boolean;
  offline: boolean;
  sair: () => void;
  telaCheia?: () => void;
}) {
  const [emTelaCheia, setEmTelaCheia] = useState(true);
  // Mantém a tela da TV/notebook acesa enquanto o telão estiver aberto (Screen Wake Lock).
  useEffect(() => {
    let trava: { release: () => Promise<void> } | null = null;
    let ativo = true;
    async function pedir() {
      if (document.hidden || !("wakeLock" in navigator)) return;
      try {
        const nova = await (navigator as Navigator & { wakeLock: { request: (tipo: "screen") => Promise<{ release: () => Promise<void> }> } })
          .wakeLock.request("screen");
        if (ativo) trava = nova;
        else void nova.release();
      } catch {
        // Sem permissão ou bateria fraca: segue sem a trava.
      }
    }
    document.addEventListener("visibilitychange", pedir);
    void pedir();
    return () => {
      ativo = false;
      document.removeEventListener("visibilitychange", pedir);
      void trava?.release().catch(() => {});
    };
  }, []);
  useEffect(() => {
    const atualizar = () => setEmTelaCheia(Boolean(document.fullscreenElement) || !document.fullscreenEnabled);
    const quadro = setTimeout(atualizar, 0);
    document.addEventListener("fullscreenchange", atualizar);
    return () => {
      clearTimeout(quadro);
      document.removeEventListener("fullscreenchange", atualizar);
    };
  }, []);
  const [selecionada, setSelecionada] = useState<(typeof CENAS)[number]["id"]>("painel");
  const [pausada, setPausada] = useState(false);
  const [qrAberto, setQrAberto] = useState(false);
  const [posicaoFoto, setPosicaoFoto] = useState(0);
  const { fotos, destaque, carregando } = useFotosTelao(pronto);
  const cenas = destaque ? CENAS : CENAS.filter(({ id }) => id !== "destaque");
  const indice = selecionada === "destaque" && !destaque
    ? cenas.findIndex(({ id }) => id === "fotos")
    : cenas.findIndex(({ id }) => id === selecionada);
  const cena = pronto ? cenas[indice] : CENAS[0];
  useRotacao(pronto && !pausada && !qrAberto, cena.duracao, () => setSelecionada(cenas[(indice + 1) % cenas.length].id));

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-2">
        <div className="flex items-center gap-2.5">
          <LogoChoppBi className="size-9 shrink-0" />
          <h1 className="text-xl font-bold tracking-tight xl:text-2xl">CHOPP BI</h1>
          {offline && <span role="status" className="text-xs font-medium text-error">Sem conexão</span>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {pronto && (
            <>
              <div role="group" aria-label="Telas do telão" className="flex flex-wrap gap-1 rounded-full border border-border bg-card p-1">
                {cenas.map(({ id, titulo, icone: Icone }) => (
                  <Button key={id} type="button" size="sm" variant="ghost"
                    aria-pressed={cena.id === id}
                    className={cn("min-h-9 rounded-full", cena.id === id && "bg-cerveja/20 text-foreground")}
                    onClick={() => setSelecionada(id)}>
                    <Icone aria-hidden="true" /> {titulo}
                  </Button>
                ))}
              </div>
              <Button type="button" variant="outline" size="icon" className="size-10 rounded-full"
                title={pausada ? "Retomar apresentação" : "Pausar apresentação"}
                aria-label={pausada ? "Retomar apresentação" : "Pausar apresentação"} onClick={() => setPausada((valor) => !valor)}>
                {pausada ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              </Button>
            </>
          )}
          {telaCheia && !emTelaCheia && (
            <Button type="button" variant="outline" size="touch" className="rounded-full" onClick={telaCheia}>
              <Maximize aria-hidden="true" /> Tela cheia
            </Button>
          )}
          <Button type="button" variant="outline" size="touch" className="rounded-full" onClick={sair}>
            <Minimize2 aria-hidden="true" /> Sair do telão
          </Button>
          {pronto && cena.id === "painel" && (
            <Dialog open={qrAberto} onOpenChange={setQrAberto}>
              <DialogTrigger aria-label="Ampliar QR Code do convite" className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ROTA_QR} width={64} height={64} alt="QR Code do convite da festa" className="size-16 rounded-lg bg-white" />
              </DialogTrigger>
              <DialogContent closeLabel="Fechar QR Code" className="sm:max-w-md">
                <DialogTitle>Escaneie para entrar na festa</DialogTitle>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ROTA_QR} width={384} height={384} alt="QR Code ampliado do convite" className="aspect-square w-full rounded-lg bg-white" />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </header>
      {cena.id === "painel" && children}
      {cena.id === "qr" && <ConviteTelao />}
      {(cena.id === "destaque" || cena.id === "fotos") && (
        <FotosTelao key={cena.id} fotos={fotos} destaque={cena.id === "destaque" ? destaque : null}
          carregando={carregando} pausada={pausada} posicao={posicaoFoto}
          mover={(delta) => setPosicaoFoto((atual) => (atual + delta + fotos.length) % fotos.length)} />
      )}
    </>
  );
}

function ConviteTelao() {
  return (
    <section aria-labelledby="convite-telao" className="grid min-h-[calc(100dvh-8rem)] items-center gap-6 rounded-3xl border border-border bg-areia px-[clamp(1.5rem,5vw,6rem)] py-6 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <h2 id="convite-telao" className="max-w-[12ch] text-balance font-display text-[clamp(2rem,5vw,6rem)] leading-[1.04] font-bold tracking-tight">Entre na festa</h2>
        <p className="max-w-[28ch] text-pretty text-[clamp(1rem,2vw,2rem)] text-muted-foreground">Aponte a câmera do celular para o QR Code.</p>
      </div>
      <div className="justify-self-center overflow-hidden rounded-[clamp(1rem,2vw,2.25rem)] border border-border bg-white shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ROTA_QR} width={480} height={480} alt="QR Code para entrar na festa" className="size-[min(64dvh,41vw)] max-w-full [image-rendering:pixelated]" />
      </div>
    </section>
  );
}

function useFotosTelao(ativa: boolean) {
  const [feed, setFeed] = useState<{ fotos: ItemFeed[]; destaque: ItemFeed | null }>({ fotos: [], destaque: null });
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (!ativa) return;
    const controle = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function carregar() {
      try {
        const resposta = await fetch("/api/feed", { cache: "no-store", signal: controle.signal });
        const { itens, fotoDestaque } = await lerResposta<FeedDados>(resposta);
        if (!controle.signal.aborted) setFeed({ fotos: itens.filter((item) => item.foto).slice(0, 12), destaque: fotoDestaque ?? null });
      } catch {
        // Retém as últimas fotos recebidas durante uma falha temporária.
      } finally {
        if (!controle.signal.aborted) {
          setCarregando(false);
          timer = setTimeout(carregar, ATUALIZAR_FOTOS);
        }
      }
    }
    void carregar();
    return () => {
      controle.abort();
      clearTimeout(timer);
    };
  }, [ativa]);

  return { ...feed, carregando };
}

function FotosTelao({ fotos, destaque, carregando, pausada, posicao, mover }: {
  fotos: ItemFeed[];
  destaque: ItemFeed | null;
  carregando: boolean;
  pausada: boolean;
  posicao: number;
  mover: (delta: -1 | 1) => void;
}) {
  const total = destaque ? 1 : fotos.length;
  const indice = total ? posicao % total : 0;
  const foto = destaque ?? fotos[indice];

  useRotacao(!pausada && total > 1, DURACAO_FOTO, () => mover(1));

  const legenda = foto?.tipo === "copo" ? foto.legenda : foto?.texto;
  const reacoes = foto ? REACOES.filter(({ tipo }) => (foto.contagens[tipo] ?? 0) > 0 && !(destaque && tipo === "foto-capa")) : [];
  const votos = destaque?.contagens["foto-capa"] ?? 0;

  return (
    <section aria-labelledby="fotos-telao" className={cn("grid min-h-[calc(100dvh-8rem)] overflow-hidden rounded-3xl border border-border bg-card lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]", destaque && "border-cerveja/65")}>
      {foto?.foto ? (
        <div className={cn("grid min-w-0 place-items-center bg-areia/50 p-[clamp(0.75rem,2vw,2rem)]", destaque && "bg-cerveja/15")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={foto.id} src={foto.foto} alt={`Foto publicada por ${foto.nome}`} className="max-h-[calc(100dvh-12rem)] w-full rounded-xl object-contain motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500" />
        </div>
      ) : (
        <div className="grid place-items-center bg-areia/50 py-10">
          <Images aria-hidden="true" className="size-24 text-muted-foreground" />
        </div>
      )}
      <div className="flex min-w-0 flex-col justify-center gap-4 p-[clamp(1rem,3vw,3.5rem)]">
        <h2 id="fotos-telao" className={cn("text-base font-semibold text-muted-foreground", destaque && "flex items-center gap-2 text-xl text-primary")}>
          {destaque && <IconeReacao tipo="foto-capa" className="size-8" />}
          {destaque ? "Foto em destaque" : "Fotos do feed"}
        </h2>
        {foto ? (
          <>
            <div className="space-y-1">
              <p className="wrap-anywhere font-display text-[clamp(1.75rem,3.3vw,4.5rem)] leading-tight font-bold tracking-tight">{foto.nome}</p>
              {foto.area && <p className="wrap-anywhere text-lg text-muted-foreground">{foto.area}</p>}
            </div>
            {legenda && <p className="wrap-anywhere text-[clamp(1rem,1.55vw,1.75rem)]">{legenda}</p>}
            {destaque && (
              <p className="w-fit rounded-full bg-cerveja/20 px-4 py-2 font-semibold text-primary">
                {num(votos)} {votos === 1 ? "voto" : "votos"} em Foto de capa!
              </p>
            )}
            {reacoes.length > 0 && (
              <ul aria-label="Reações à foto" className="flex flex-wrap gap-2">
                {reacoes.map(({ tipo, label }) => (
                  <li key={tipo} className="flex items-center gap-2 rounded-full bg-areia px-3 py-1.5 text-sm font-medium tabular-nums xl:text-base">
                    <IconeReacao tipo={tipo} className="size-6" /> {label} <strong>{num(foto.contagens[tipo])}</strong>
                  </li>
                ))}
              </ul>
            )}
            {total > 1 && (
              <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground tabular-nums">
                <Button type="button" size="icon" variant="outline" aria-label="Foto anterior" onClick={() => mover(-1)}>
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <span>{indice + 1} de {total}</span>
                <Button type="button" size="icon" variant="outline" aria-label="Próxima foto" onClick={() => mover(1)}>
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            )}
          </>
        ) : <p className="text-xl">{carregando ? "Carregando fotos…" : "As fotos aparecem aqui quando forem publicadas."}</p>}
      </div>
    </section>
  );
}
