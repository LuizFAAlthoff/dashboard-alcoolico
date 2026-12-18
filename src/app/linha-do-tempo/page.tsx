"use client";

import { miniaturaFoto } from "@/lib/miniaturas";

import { ChevronLeft, ChevronRight, CircleAlert, ImageIcon, Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BarraInferior } from "@/components/BarraInferior";
import { NavegacaoEvento } from "@/components/NavegacaoEvento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { hora, lerResposta, num } from "@/lib/cliente";
import type { LinhaDoTempo } from "@/lib/stats";

const PASSO_MS = 1400;
const PAUSA_FINAL_MS = 3500;

export default function LinhaDoTempoPage() {
  const [dados, setDados] = useState<LinhaDoTempo | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [inicio, setInicio] = useState<number | null>(null);
  const botaoApresentacao = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const controle = new AbortController();
    fetch("/api/linha-do-tempo", { cache: "no-store", signal: controle.signal })
      .then(lerResposta<LinhaDoTempo>)
      .then((lista) => { if (!controle.signal.aborted) setDados(lista); })
      .catch(() => { if (!controle.signal.aborted) setFalhou(true); });
    return () => controle.abort();
  }, [tentativa]);

  const sair = useCallback(() => {
    setInicio(null);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    requestAnimationFrame(() => botaoApresentacao.current?.focus());
  }, []);

  function apresentar(indice: number) {
    setInicio(indice);
    void document.documentElement.requestFullscreen?.().catch(() => {});
  }

  if (inicio !== null && dados?.length) return <Apresentacao pessoas={dados} inicio={inicio} sair={sair} />;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 lg:pb-8 xl:px-8">
      <header className="border-b border-border pb-4 lg:space-y-4">
        <NavegacaoEvento atual="linha" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="text-[28px]/[34px] font-[650] tracking-tight">Evolução</h1><p className="mt-1 text-muted-foreground">Selfies da festa, copo a copo por participante.</p></div>
          {Boolean(dados?.length) && <Button ref={botaoApresentacao} size="touch" onClick={() => apresentar(0)}><Play className="size-4" aria-hidden="true" /> Modo apresentação</Button>}
        </div>
      </header>

      {falhou ? (
        <Alert variant="destructive" className="p-4">
          <CircleAlert aria-hidden="true" /><AlertTitle>Não foi possível carregar as selfies</AlertTitle>
          <AlertDescription>Confira sua conexão e tente novamente.</AlertDescription>
          <Button size="touch" variant="secondary" className="col-start-2 mt-2 justify-self-start" onClick={() => { setFalhou(false); setTentativa((n) => n + 1); }}>Tentar novamente</Button>
        </Alert>
      ) : !dados ? (
        <Skeleton role="status" aria-label="Carregando selfies" className="h-56 motion-reduce:animate-none" />
      ) : dados.length === 0 ? (
        <Empty className="min-h-64 border border-border bg-card">
          <EmptyHeader><EmptyMedia variant="icon"><ImageIcon aria-hidden="true" /></EmptyMedia><h2 className="text-lg font-semibold">Nenhuma selfie registrada</h2><EmptyDescription>As fotos aparecem aqui depois do primeiro registro com selfie.</EmptyDescription></EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {dados.map((pessoa, indice) => <FotosParticipante key={pessoa.id} pessoa={pessoa} apresentar={() => apresentar(indice)} />)}
        </div>
      )}

      <BarraInferior atual="linha" />
    </main>
  );
}

function FotosParticipante({ pessoa, apresentar }: { pessoa: LinhaDoTempo[number]; apresentar: () => void }) {
  const ancora = `participante-${pessoa.id}`;
  const titulo = `titulo-${pessoa.id}`;
  return (
    <Card id={ancora} role="region" aria-labelledby={titulo} className="min-w-0 scroll-mt-4 border border-border ring-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="min-w-0"><h2 id={titulo} className="wrap-anywhere text-lg font-semibold">{pessoa.nome}</h2><p className="wrap-anywhere text-sm text-muted-foreground">{pessoa.area}</p></div>
        <Button size="touch" variant="ghost" className="px-2 text-muted-foreground" onClick={apresentar}><Play className="size-4" aria-hidden="true" /> Apresentar</Button>
      </CardHeader>
      <CardContent>
        <Carousel aria-label={`Selfies de ${pessoa.nome}`} opts={{ align: "start", breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } } }}>
          <CarouselContent className="-ml-2">
            {pessoa.fotos.map((foto) => (
              <CarouselItem key={foto.id} aria-roledescription="foto" className="basis-28 pl-2 sm:basis-32">
                <figure className="space-y-1.5">
                  <Dialog>
                    <DialogTrigger aria-label={`Ampliar selfie de ${pessoa.nome}, copo ${foto.n}`} className="block w-full rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                      <AspectRatio ratio={3 / 4} className="overflow-hidden rounded-md bg-background">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={miniaturaFoto(foto.foto, "feed")} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
                      </AspectRatio>
                    </DialogTrigger>
                    <DialogContent closeLabel="Fechar selfie" className="gap-2 pt-12 data-open:duration-180 data-closed:duration-120 motion-reduce:animate-none sm:max-w-lg">
                      <DialogTitle>{pessoa.nome} · Copo {foto.n}</DialogTitle>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={foto.foto} alt={`Selfie de ${pessoa.nome}`} className="max-h-[68dvh] w-full rounded-md object-contain" />
                    </DialogContent>
                  </Dialog>
                  <figcaption className="text-center text-xs text-muted-foreground tabular-nums">Copo {foto.n} · {hora(foto.criadoEm)}</figcaption>
                </figure>
              </CarouselItem>
            ))}
          </CarouselContent>
          {pessoa.fotos.length > 1 && <div className="mt-2 flex justify-end gap-1"><CarouselPrevious variant="ghost" aria-label="Selfie anterior" className="static m-0 size-11" /><CarouselNext variant="ghost" aria-label="Próxima selfie" className="static m-0 size-11" /></div>}
        </Carousel>
      </CardContent>
    </Card>
  );
}

function Apresentacao({ pessoas, inicio, sair }: { pessoas: LinhaDoTempo; inicio: number; sair: () => void }) {
  const [posicao, setPosicao] = useState({ pessoa: inicio, foto: 0 });
  const [pausado, setPausado] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const sairBotao = useRef<HTMLButtonElement>(null);
  const pessoa = pessoas[posicao.pessoa];
  const foto = pessoa.fotos[posicao.foto];
  const reveladas = pessoa.fotos.slice(Math.max(0, posicao.foto - 5), posicao.foto + 1);

  const mover = useCallback((delta: -1 | 1) => {
    setPosicao((anterior) => {
      const proximaFoto = anterior.foto + delta;
      if (proximaFoto >= 0 && proximaFoto < pessoas[anterior.pessoa].fotos.length) return { ...anterior, foto: proximaFoto };
      const proximaPessoa = (anterior.pessoa + delta + pessoas.length) % pessoas.length;
      return { pessoa: proximaPessoa, foto: delta === 1 ? 0 : pessoas[proximaPessoa].fotos.length - 1 };
    });
  }, [pessoas]);

  useEffect(() => sairBotao.current?.focus(), []);

  useEffect(() => {
    if (pausado) return;
    const tempo = setTimeout(() => mover(1), posicao.foto === pessoa.fotos.length - 1 ? PAUSA_FINAL_MS : PASSO_MS);
    return () => clearTimeout(tempo);
  }, [mover, pausado, pessoa, posicao]);

  useEffect(() => {
    function tecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") sair();
      else if (evento.key === "ArrowLeft") mover(-1);
      else if (evento.key === "ArrowRight") mover(1);
      else if (evento.key === " " && !(evento.target instanceof HTMLButtonElement)) {
        evento.preventDefault();
        setPausado((valor) => !valor);
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [mover, sair]);

  return (
    <main className="fixed inset-0 z-20 grid grid-rows-[auto_minmax(0,1fr)_auto] gap-3 overflow-y-auto bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:gap-5 sm:p-8">
      <header className="flex min-w-0 items-start justify-between gap-4 border-b border-border pb-3">
        <div className="min-w-0"><p className="text-sm text-muted-foreground tabular-nums">Participante {num(posicao.pessoa + 1)} de {num(pessoas.length)}</p><h1 className="wrap-anywhere text-2xl font-semibold tracking-tight sm:text-4xl">{pessoa.nome}</h1><p className="wrap-anywhere text-sm text-muted-foreground">{pessoa.area}</p></div>
        <Button ref={sairBotao} size="touch" variant="secondary" onClick={sair}><X className="size-4" aria-hidden="true" /> Sair</Button>
      </header>
      <QuadroFoto pessoa={pessoa} foto={foto} className="lg:hidden" />
      <div className="hidden min-h-0 min-w-0 gap-4 lg:grid" style={{ gridTemplateColumns: `repeat(${reveladas.length}, minmax(0, 1fr))` }}>
        {reveladas.map((imagem) => <QuadroFoto key={imagem.id} pessoa={pessoa} foto={imagem} />)}
      </div>
      <footer className="flex flex-wrap items-center justify-center gap-2 border-t border-border pt-3 sm:gap-3">
        <Button size="touch" variant="outline" className="size-11 px-0" aria-label="Selfie anterior" onClick={() => mover(-1)}><ChevronLeft className="size-5" aria-hidden="true" /></Button>
        <Button size="touch" variant="secondary" onClick={() => setPausado(!pausado)}>{pausado ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}{pausado ? "Continuar" : "Pausar"}</Button>
        <Button size="touch" variant="outline" className="size-11 px-0" aria-label="Próxima selfie" onClick={() => mover(1)}><ChevronRight className="size-5" aria-hidden="true" /></Button>
      </footer>
    </main>
  );
}

function QuadroFoto({ pessoa, foto, className = "" }: { pessoa: LinhaDoTempo[number]; foto: LinhaDoTempo[number]["fotos"][number]; className?: string }) {
  return (
    <figure className={`flex min-h-0 min-w-0 flex-col items-center justify-center gap-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={foto.foto} alt={`${pessoa.nome}, copo ${foto.n}`} className="max-h-full min-h-0 min-w-0 rounded-xl object-contain" />
      <figcaption className="text-center text-sm text-muted-foreground tabular-nums">Copo {num(foto.n)} de {num(pessoa.total)} · {hora(foto.criadoEm)}</figcaption>
    </figure>
  );
}
