"use client";

import { Camera, CircleAlert, Maximize2, Minimize2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Area, AreaChart, AreaRevealShape, CartesianGrid, matchByDataKey, XAxis, YAxis, type AreaRevealShapeProps } from "recharts";
import { BarraInferior } from "@/components/BarraInferior";
import { LinkBotaoChopp } from "@/components/BotaoChopp";
import {
  IconeAreaSedenta,
  IconeCopos,
  IconeEmbalado,
  IconeEstoque,
  IconeLider,
  IconeLitros,
  IconeMedia,
  IconeParticipantes,
  IconeRitmo,
  IconeUltimaRodada,
  LogoChoppBi,
  MedalhaPosicao,
} from "@/components/IconesChopp";
import { NavegacaoEvento } from "@/components/NavegacaoEvento";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { hora, lerResposta, lerToken, num, useToken } from "@/lib/cliente";
import { HORARIO_FESTA, INTERVALO_SERIE_MIN, JANELA_RITMO_MIN, MIN_REGISTROS_PREVISAO, RESERVA_LITROS } from "@/lib/config";
import type { Dashboard } from "@/lib/stats";
import { cn } from "@/lib/utils";

const ATUALIZAR_MS = 5000;
const LIMITE_RANKING_MOBILE = 5;
const LIMITE_RANKING_DESKTOP = 7;
const configuracaoGrafico = { acumulado: { label: "Copos", color: "var(--primary)" } };
const acompanharHorario = matchByDataKey("t");
const diaBrasilia = new Intl.DateTimeFormat("pt-BR", { timeZone: HORARIO_FESTA.fuso, day: "2-digit", month: "2-digit" });
const horaBrasilia = new Intl.DateTimeFormat("pt-BR", { timeZone: HORARIO_FESTA.fuso, hour: "2-digit", minute: "2-digit" });
const inicioFesta = Date.parse(HORARIO_FESTA.inicio);
const fimFesta = Date.parse(HORARIO_FESTA.fim);
const rotuloHorario = (instante: number) => horaBrasilia.format(instante).replace(/:00$/, "h").replace(":", "h");

type EuResumo = {
  participante: { id: string; nome: string; area: string };
  copos: number;
  posicao: number | null;
};

type PrevisaoEstoque = { texto: string; horario?: string; data?: string; duraAteOFim?: boolean };

function calcularPrevisaoEstoque(kpis: Dashboard["kpis"], agora: string): PrevisaoEstoque {
  if (kpis.estoqueRestanteL <= 0) return { texto: "Esgotado" };
  if (!kpis.fimPrevisto) {
    if (kpis.registrosNaJanela > 0) return { texto: "Calculando o ritmo" };
    return { texto: kpis.copos > 0 ? "Sem registros recentes" : "Aguardando registros" };
  }
  const instante = Date.parse(agora);
  const fim = Date.parse(kpis.fimPrevisto);
  if (instante >= inicioFesta && instante < fimFesta && fim >= fimFesta) {
    return { texto: `Deve durar até as ${rotuloHorario(fimFesta)}`, duraAteOFim: true };
  }
  const data = diaBrasilia.format(fim);
  return {
    texto: horaBrasilia.format(fim),
    horario: kpis.fimPrevisto,
    data: data === diaBrasilia.format(instante) ? undefined : data,
  };
}

function progressoPrevisao(kpis: Dashboard["kpis"]) {
  const registros = kpis.registrosNaJanela;
  return kpis.estoqueRestanteL > 0 && registros > 0 && registros < MIN_REGISTROS_PREVISAO
    ? `${registros} de ${MIN_REGISTROS_PREVISAO} registros em ${JANELA_RITMO_MIN} min`
    : null;
}

export default function Painel() {
  const [dados, setDados] = useState<Dashboard | null>(null);
  const [eu, setEu] = useState<EuResumo | null>(null);
  const [offline, setOffline] = useState(false);
  const [semConvite, setSemConvite] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [modoTelao, setModoTelao] = useState(false);
  const fullscreenAtivo = useRef(false);
  const token = useToken();

  useEffect(() => {
    const controle = new AbortController();
    let intervalo: ReturnType<typeof setTimeout>;
    let buscando = false;
    let bloqueado = false;
    async function buscar() {
      if (document.hidden || buscando || bloqueado || controle.signal.aborted) return;
      buscando = true;
      try {
        const resposta = await fetch("/api/dashboard", { cache: "no-store", signal: controle.signal });
        if (resposta.status === 403) {
          bloqueado = true;
          setSemConvite(true);
          setDados(null);
          setOffline(false);
          return;
        }
        const painel = await lerResposta<Dashboard>(resposta);
        const tokenAtual = lerToken();
        let meuResumo: EuResumo | null = null;
        if (tokenAtual) {
          const rEu = await fetch("/api/eu", {
            headers: { "x-token": tokenAtual },
            cache: "no-store",
            signal: controle.signal,
          }).catch(() => null);
          if (rEu?.ok) {
            meuResumo = await rEu.json().catch(() => null);
          }
        }
        if (!controle.signal.aborted) {
          setDados((anterior) => {
            const serie = anterior?.serie;
            const semMudanca = serie?.length === painel.serie.length && serie.every((ponto, indice) => {
              const novo = painel.serie[indice];
              return ponto.t === novo.t && ponto.acumulado === novo.acumulado && ponto.litros === novo.litros && ponto.copos === novo.copos;
            });
            return { ...painel, serie: semMudanca && serie ? serie : painel.serie };
          });
          setEu(meuResumo);
          setOffline(false);
          setSemConvite(false);
        }
      } catch {
        if (!controle.signal.aborted) setOffline(true);
      } finally {
        buscando = false;
        if (!controle.signal.aborted && !document.hidden && !bloqueado) intervalo = setTimeout(buscar, ATUALIZAR_MS);
      }
    }
    function aoMudarVisibilidade() {
      clearTimeout(intervalo);
      void buscar();
    }
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    void buscar();
    return () => {
      controle.abort();
      clearTimeout(intervalo);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, [tentativa, token]);

  const sairTelao = useCallback(() => {
    fullscreenAtivo.current = false;
    setModoTelao(false);
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  const alternarTelao = useCallback(() => {
    if (modoTelao) {
      sairTelao();
    } else {
      setModoTelao(true);
      const req = document.documentElement.requestFullscreen?.();
      if (req && typeof req.then === "function") {
        req
          .then(() => {
            fullscreenAtivo.current = true;
          })
          .catch(() => {
            fullscreenAtivo.current = false;
          });
      }
    }
  }, [modoTelao, sairTelao]);

  useEffect(() => {
    if (!modoTelao) return;
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") sairTelao();
    }
    function aoMudarFullscreen() {
      if (fullscreenAtivo.current && !document.fullscreenElement) {
        fullscreenAtivo.current = false;
        setModoTelao(false);
      }
    }
    window.addEventListener("keydown", aoTeclar);
    document.addEventListener("fullscreenchange", aoMudarFullscreen);
    document.addEventListener("webkitfullscreenchange", aoMudarFullscreen);
    return () => {
      window.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("fullscreenchange", aoMudarFullscreen);
      document.removeEventListener("webkitfullscreenchange", aoMudarFullscreen);
    };
  }, [modoTelao, sairTelao]);

  const percentualEstoque = dados?.kpis.estoqueLitros
    ? Math.min(100, Math.max(0, (dados.kpis.estoqueRestanteL / dados.kpis.estoqueLitros) * 100))
    : 0;
  const estoqueCritico = Boolean(dados && (dados.kpis.estoqueRestanteL <= 0 || percentualEstoque <= 15));

  return (
    <main
      className={cn(
        "mx-auto w-full max-w-[1680px] space-y-3.5 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:space-y-4 lg:pt-5 lg:pb-6 xl:px-7",
        modoTelao && "pb-6",
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <LogoChoppBi className="size-10 shrink-0 sm:size-11" />
          <div className="min-w-0">
            <h1 className="text-[clamp(1.25rem,4vw,1.75rem)] leading-tight font-bold tracking-tight">CHOPP BI</h1>
            <p className="text-xs leading-5 text-muted-foreground sm:text-sm">
              {diaBrasilia.format(inicioFesta)} ·{" "}
              <time dateTime={HORARIO_FESTA.inicio}>{rotuloHorario(inicioFesta)}</time>
              {"–"}<time dateTime={HORARIO_FESTA.fim}>{rotuloHorario(fimFesta)}</time> · Brasília
            </p>
            <div className="flex flex-wrap items-center gap-x-2 text-xs leading-5 text-muted-foreground sm:text-sm">
              <span className="hidden 2xl:inline">Business Intelligence aplicado à confraternização</span>
              <span className="hidden 2xl:inline" aria-hidden="true">·</span>
              <span
                role="status"
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  offline ? "text-error" : dados && "text-success",
                )}
              >
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                {semConvite ? "Acesso pelo convite" : offline ? "Reconectando" : dados ? "Ao vivo" : "Conectando"}
              </span>
              {dados && (
                <time className="tabular-nums" dateTime={dados.agora}>
                  Atualizado às {hora(dados.agora)}
                </time>
              )}
            </div>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-2 lg:w-auto lg:justify-end lg:gap-3">
          {!modoTelao && <NavegacaoEvento atual="painel" />}
          {modoTelao && dados && (
            <div className="flex items-center gap-2">
              <span className="max-w-28 text-right text-sm font-medium">Escaneie para entrar</span>
              <Dialog>
                <DialogTrigger aria-label="Ampliar QR Code do convite" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/api/evento/qr" width={80} height={80} alt="QR Code do convite da festa" className="rounded-md bg-white" />
                </DialogTrigger>
                <DialogContent closeLabel="Fechar QR Code" className="sm:max-w-md">
                  <DialogTitle>Escaneie para entrar na festa</DialogTitle>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/api/evento/qr" width={384} height={384} alt="QR Code ampliado do convite" className="aspect-square w-full rounded-lg bg-white" />
                </DialogContent>
              </Dialog>
            </div>
          )}
          {token && !modoTelao && (
            <div className="hidden lg:block">
              <LinkBotaoChopp
                href="/copo"
                rotulo="Registrar copo"
                compacto
                icone={<Camera className="size-4" />}
                className="w-auto"
              />
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            size="touch"
            onClick={alternarTelao}
            className="hidden rounded-full lg:inline-flex"
          >
            {modoTelao ? (
              <>
                <Minimize2 className="size-4" aria-hidden="true" /> Sair do telão
              </>
            ) : (
              <>
                <Maximize2 className="size-4" aria-hidden="true" /> Modo telão
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Faixa "Sua posição" no desktop */}
      {eu && !modoTelao && (
        <Link
          href="/perfil"
          className="hidden min-h-11 items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/[0.08] px-3.5 py-2 text-sm transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:flex"
        >
          <span className="min-w-0 truncate">
            <strong className="font-semibold text-foreground">Você ({eu.participante.nome}):</strong>{" "}
            <span className="text-muted-foreground tabular-nums">
              {num(eu.copos)} {eu.copos === 1 ? "copo" : "copos"} ·{" "}
              {eu.posicao ? `${num(eu.posicao)}º no ranking` : "Ainda sem copos"}
            </span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-primary">Meu perfil →</span>
        </Link>
      )}

      {semConvite ? (
        <Alert>
          <CircleAlert aria-hidden="true" />
          <AlertTitle>Acesse pelo convite</AlertTitle>
          <AlertDescription>Abra o link enviado pela organização para ver o painel.</AlertDescription>
        </Alert>
      ) : dados ? (
        <div className="grid min-w-0 gap-3 xl:grid-cols-7 xl:gap-3.5">
          {/* KPIs principais: no topo em todas as larguras */}
          <section
            aria-label="Resumo de consumo"
            className="order-1 grid min-w-0 grid-cols-2 gap-3 xl:col-span-2"
          >
            <Metrica
              titulo="Copos registrados"
              valor={num(dados.kpis.copos)}
              icone={<IconeCopos />}
            />
            <Metrica
              titulo="Litros consumidos"
              valor={num(dados.kpis.litros, 1)}
              unidade="L"
              icone={<IconeLitros />}
            />
          </section>

          <BarrilMobile dados={dados} percentual={percentualEstoque} critico={estoqueCritico} />
          <PodioMobile dados={dados.ranking} meuId={eu?.participante.id} />

          {/* No desktop, a previsão ocupa duas colunas na faixa de indicadores. */}
          <section
            aria-label="Ritmo, participantes e estoque"
            className="order-2 hidden min-w-0 grid-cols-5 gap-3 lg:grid xl:col-span-5"
          >
            <Metrica
              titulo="Ritmo atual"
              valor={num(dados.kpis.ritmoHora)}
              unidade="copos/h"
              detalhe="última hora"
              icone={<IconeRitmo />}
            />
            <Metrica
              titulo="Média por bebedor"
              valor={num(dados.kpis.mediaPorPessoa, 1)}
              unidade="copos"
              detalhe={`${num(dados.kpis.bebedores)} com registro`}
              icone={<IconeMedia />}
            />
            <Metrica
              titulo="Participantes"
              valor={num(dados.kpis.participantes)}
              detalhe={`${num(dados.kpis.ativos)} ${dados.kpis.ativos === 1 ? "ativo na última hora" : "ativos na última hora"}`}
              icone={<IconeParticipantes />}
            />
            <CardEstoque
              kpis={dados.kpis}
              agora={dados.agora}
              percentual={percentualEstoque}
              critico={estoqueCritico}
            />
          </section>

          <div className="order-4 grid min-w-0 gap-3 lg:order-3 xl:col-span-7 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] xl:gap-4">
            <div className="grid min-w-0 content-start gap-3 xl:gap-4">
              <Grafico dados={dados} />

              <div className="hidden gap-4 lg:grid lg:grid-cols-2">
                <Card
                  role="region"
                  aria-labelledby="copos-por-area"
                  className="min-w-0 gap-2 border border-border ring-0 [--card-spacing:--spacing(4)]"
                >
                  <CardHeader>
                    <h2 id="copos-por-area" className="text-base font-semibold tracking-tight">
                      Copos por área
                    </h2>
                  </CardHeader>
                  <CardContent>
                    <RankingAreas dados={dados.areas} />
                  </CardContent>
                </Card>

                <CardInsights dados={dados} headingId="insights-desktop" />
              </div>
            </div>

            <Card
              role="region"
              aria-labelledby="ranking-individual"
              className="hidden min-w-0 flex-col gap-2 border border-border ring-0 [--card-spacing:--spacing(4)] lg:flex"
            >
              <CardHeader>
                <h2 id="ranking-individual" className="text-base font-semibold tracking-tight">
                  Ranking individual
                </h2>
              </CardHeader>
              <CardContent className="min-w-0 flex-1">
                <RankingPessoas
                  dados={dados.ranking}
                  limite={LIMITE_RANKING_DESKTOP}
                  meuId={eu?.participante.id}
                />
              </CardContent>
            </Card>
          </div>

          <div className="order-5 min-w-0 space-y-3 lg:hidden">
            <Card role="region" aria-labelledby="areas-mobile" className="min-w-0 border border-border ring-0">
              <CardHeader>
                <h2 id="areas-mobile" className="text-lg leading-6 font-semibold tracking-tight">Copos por área</h2>
              </CardHeader>
              <CardContent>
                <RankingAreas dados={dados.areas} />
              </CardContent>
            </Card>
            <IndicadoresMobile kpis={dados.kpis} />
            <CardInsights dados={dados} headingId="insights-mobile" />
          </div>
        </div>
      ) : offline ? (
        <Alert variant="destructive" className="p-4">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>Não foi possível carregar o painel</AlertTitle>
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
        <div role="status" aria-label="Carregando painel" className="space-y-3">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-7">
            <Skeleton className="h-24 motion-reduce:animate-none" />
            <Skeleton className="h-24 motion-reduce:animate-none" />
            <Skeleton className="hidden h-24 motion-reduce:animate-none xl:block" />
            <Skeleton className="hidden h-24 motion-reduce:animate-none xl:block" />
            <Skeleton className="hidden h-24 motion-reduce:animate-none xl:block" />
            <Skeleton className="hidden h-24 motion-reduce:animate-none xl:col-span-2 xl:block" />
          </div>
          <Skeleton className="h-72 motion-reduce:animate-none" />
        </div>
      )}

      {!modoTelao && <BarraInferior atual="painel" />}
    </main>
  );
}

const classeCardMetrica = "relative isolate min-h-24 min-w-0 justify-between gap-1 overflow-hidden border border-border bg-gradient-to-b from-white/[0.028] to-transparent ring-0 [--card-spacing:--spacing(3)] sm:min-h-28 sm:[--card-spacing:--spacing(3.5)] xl:min-h-32";

function BarrilMobile({ dados, percentual, critico }: { dados: Dashboard; percentual: number; critico: boolean }) {
  const { kpis } = dados;
  const esgotado = kpis.estoqueRestanteL <= 0;
  const previsao = calcularPrevisaoEstoque(kpis, dados.agora);
  const progresso = progressoPrevisao(kpis);

  return (
    <Card role="region" aria-labelledby="estoque-mobile" className={cn(
      "order-2 min-w-0 gap-0 border bg-gradient-to-br ring-0 [--card-spacing:--spacing(3)] lg:hidden",
      critico ? "border-error/45 from-error/10 to-card" : "border-primary/35 from-primary/10 to-card",
    )}>
      <CardContent className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:gap-4">
        <div
          role="progressbar"
          aria-label="Percentual do estoque restante"
          aria-valuenow={Number(percentual.toFixed(1))}
          aria-valuetext={`${num(kpis.estoqueRestanteL, 1)} de ${num(kpis.estoqueLitros)} litros`}
          className="relative isolate h-[58px] w-[88px] overflow-hidden rounded-[26%/40%] border-2 border-[#87919f] bg-[#1a2029] shadow-[inset_0_3px_6px_#000a,0_4px_10px_#0004] sm:h-[68px] sm:w-[114px]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-black/30" />
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-x-0 bottom-0 overflow-hidden transition-[height] duration-500 ease-out motion-reduce:transition-none",
              critico ? "bg-gradient-to-t from-[#9a3525] to-[#f58857]" : "bg-gradient-to-t from-[#a34d13] via-[#d68517] to-[#ffc452]",
            )}
            style={{ height: `${percentual}%` }}
          >
            <div className="absolute inset-x-0 top-0 h-1 border-b border-white/40 bg-amber-100/80" />
            <div className="absolute bottom-2 left-[38%] size-1 rounded-full border border-amber-100/60" />
            <div className="absolute right-[35%] bottom-4 size-1.5 rounded-full border border-amber-100/55" />
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[17%] w-1.5 border-x border-[#bac5d2]/70 bg-gradient-to-b from-[#8b96a6] via-[#414d5c] to-[#707d8f] shadow-[1px_0_4px_#0008]" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-[17%] w-1.5 border-x border-[#bac5d2]/70 bg-gradient-to-b from-[#8b96a6] via-[#414d5c] to-[#707d8f] shadow-[-1px_0_4px_#0008]" />
        </div>
        <div className="min-w-0 space-y-1">
          <h2 id="estoque-mobile" className={cn("text-xs font-semibold", critico ? "text-error" : "text-primary")}>
            {critico && !esgotado ? "Estoque baixo" : "Estoque de chopp"}
          </h2>
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground tabular-nums">
            <strong className={cn("text-2xl/7 font-semibold tracking-tight text-foreground", esgotado && "text-error")}>
              {num(kpis.estoqueRestanteL, 1)} L
            </strong>
            <span>de {num(kpis.estoqueLitros)} L</span>
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {previsao.horario ? (
              <>Fim previsto <time dateTime={previsao.horario} className="font-medium text-foreground">
                {previsao.data && `${previsao.data}, `}{previsao.texto}
              </time></>
            ) : <span className={cn(previsao.duraAteOFim && "font-medium text-success")}>{previsao.texto}</span>}
          </p>
          {progresso && <p className="text-[11px] text-muted-foreground">{progresso}</p>}
          {dados.ajustes.reservaLiberada && (
            <p className="text-[11px] text-muted-foreground">Reserva de {RESERVA_LITROS} L liberada</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

const lugaresPodio = [
  "col-start-2 border-primary/45 bg-gradient-to-t from-primary/20 to-primary/[0.04] pt-5",
  "col-start-1 border-slate-300/25 bg-gradient-to-t from-slate-300/10 to-transparent pt-3",
  "col-start-3 border-orange-400/25 bg-gradient-to-t from-orange-400/10 to-transparent pt-3",
];

function PodioMobile({ dados, meuId }: { dados: Dashboard["ranking"]; meuId?: string }) {
  const [expandido, setExpandido] = useState(false);
  const pessoas = dados.filter((p) => p.copos > 0);
  const minhaPosicao = pessoas.findIndex((p) => p.id === meuId) + 1;

  return (
    <Card role="region" aria-labelledby="podio-mobile" className="order-3 min-w-0 gap-2 border border-border ring-0 [--card-spacing:--spacing(3)] lg:hidden">
      <CardHeader>
        <h2 id="podio-mobile" className="text-base font-semibold tracking-tight">Pódio da festa</h2>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {pessoas.length ? (
          <>
            <ol className="grid grid-cols-3 items-end gap-2 pt-1">
              {pessoas.slice(0, 3).map((pessoa, indice) => {
                const souEu = pessoa.id === meuId;
                const classe = cn(
                  "row-start-1 min-w-0 rounded-xl border px-1.5 pb-2 text-center",
                  lugaresPodio[indice],
                );
                const identidade = (
                  <>
                    <div className="relative mx-auto w-fit">
                      {indice === 0 && (
                        <span className="pointer-events-none absolute -top-4 left-1/2 z-10 -translate-x-1/2">
                          <IconeLider className="size-7" />
                        </span>
                      )}
                      <Retrato src={pessoa.selfie ?? pessoa.foto} nome={pessoa.nome}
                        className={cn(
                          "size-11 border border-white/35 sm:size-14",
                          indice === 0 && "size-14 border-primary/80 sm:size-17",
                        )}
                      />
                      <span className="absolute right-0 -bottom-1 rounded-full bg-background">
                        <MedalhaPosicao posicao={indice + 1} />
                      </span>
                    </div>
                    <span className="sr-only">{indice + 1}º lugar. </span>
                    <p className="mt-2 line-clamp-2 min-h-8 wrap-anywhere text-xs/4 font-semibold sm:text-sm/4">{pessoa.nome}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      <strong className="font-semibold text-foreground">{num(pessoa.copos)}</strong>{" "}
                      {pessoa.copos === 1 ? "copo" : "copos"}
                    </p>
                    {souEu && <p className="text-[11px] font-medium text-primary">Você</p>}
                  </>
                );
                return (
                  <li key={pessoa.id} className={classe}>
                    {pessoa.selfie ? (
                      <Link href={`/linha-do-tempo#participante-${pessoa.id}`}
                        className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                        {identidade}
                      </Link>
                    ) : identidade}
                  </li>
                );
              })}
            </ol>
            {minhaPosicao > 3 && (
              <p className="rounded-lg border border-primary/25 bg-primary/[0.07] px-2.5 py-1.5 text-xs tabular-nums">
                Você está em <strong className="text-primary">{num(minhaPosicao)}º lugar</strong>
              </p>
            )}
            {pessoas.length > 3 && (
              <>
                <Button type="button" size="touch" variant="ghost" className="w-full"
                  aria-expanded={expandido} aria-controls="ranking-mobile-restante" onClick={() => setExpandido(!expandido)}>
                  {expandido ? "Recolher ranking" : "Ver ranking completo"}
                </Button>
                <div id="ranking-mobile-restante" hidden={!expandido}>
                  {expandido && <RankingPessoas dados={pessoas} inicio={3} limite={pessoas.length} meuId={meuId} />}
                </div>
              </>
            )}
          </>
        ) : <p className="text-sm text-muted-foreground">O pódio aparece após o primeiro registro.</p>}
      </CardContent>
    </Card>
  );
}

function IndicadoresMobile({ kpis }: { kpis: Dashboard["kpis"] }) {
  const indicadores = [
    { titulo: "Ritmo atual", valor: num(kpis.ritmoHora), detalhe: "copos/h", icone: <IconeRitmo /> },
    { titulo: "Média por bebedor", valor: num(kpis.mediaPorPessoa, 1), detalhe: "copos", icone: <IconeMedia /> },
    { titulo: "Participantes", valor: num(kpis.participantes), detalhe: `${num(kpis.ativos)} ${kpis.ativos === 1 ? "ativo" : "ativos"} na hora`, icone: <IconeParticipantes /> },
  ];
  return (
    <Card role="region" aria-label="Outros indicadores" className="border border-border ring-0 [--card-spacing:--spacing(3)]">
      <CardContent className="grid grid-cols-3 gap-2">
        {indicadores.map(({ titulo, valor, detalhe, icone }) => (
          <div key={titulo} className="relative isolate min-w-0 overflow-hidden">
            <IlustracaoMetrica icone={icone} compacta />
            <p className="min-h-8 text-xs text-muted-foreground">{titulo}</p>
            <p className="text-xl/7 font-semibold tabular-nums">{valor}</p>
            <p className="text-[11px] text-muted-foreground">{detalhe}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function IlustracaoMetrica({ icone, compacta = false }: { icone: ReactNode; compacta?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-y-1 right-0 -z-10 w-3/5 select-none [mask-image:linear-gradient(125deg,transparent,black_60%)] lg:[mask-image:linear-gradient(to_right,transparent,black_38%)] [&_img]:size-full [&_img]:object-right",
        compacta ? "max-w-20 opacity-30" : "max-w-40 opacity-40 lg:right-1 lg:opacity-55",
      )}
    >
      {icone}
    </span>
  );
}

function Metrica({
  titulo,
  valor,
  unidade,
  detalhe,
  icone,
}: {
  titulo: string;
  valor: string;
  unidade?: string;
  detalhe?: string;
  icone: ReactNode;
}) {
  return (
    <Card className={classeCardMetrica}>
      <IlustracaoMetrica icone={icone} />
      <CardHeader>
        <p className="text-[0.8125rem] leading-4 text-muted-foreground sm:text-sm">{titulo}</p>
      </CardHeader>
      <CardContent className="space-y-0.5">
        <div className="flex flex-wrap items-baseline gap-x-1.5 text-2xl/8 font-semibold tracking-tight tabular-nums sm:text-3xl/9">
          <span className="wrap-anywhere">{valor}</span>
          {unidade && <span className="text-xs font-medium text-muted-foreground sm:text-sm">{unidade}</span>}
        </div>
        {detalhe && <p className="text-xs text-muted-foreground tabular-nums">{detalhe}</p>}
      </CardContent>
    </Card>
  );
}

function CardEstoque({
  kpis,
  agora,
  percentual,
  critico,
}: {
  kpis: Dashboard["kpis"];
  agora: string;
  percentual: number;
  critico: boolean;
}) {
  const esgotado = kpis.estoqueRestanteL <= 0;
  const previsao = calcularPrevisaoEstoque(kpis, agora);
  const progresso = progressoPrevisao(kpis);

  return (
    <Card
      role="region"
      aria-labelledby="estoque"
      className={cn(
        classeCardMetrica,
        "lg:col-span-2 lg:gap-2 lg:from-primary/[0.13] lg:to-primary/[0.025]",
        critico
          ? "lg:border-error/55 lg:from-error/[0.12] lg:to-error/[0.025]"
          : "lg:border-primary/55",
      )}
    >
      <IlustracaoMetrica icone={critico ? <IconeUltimaRodada className="opacity-65" /> : <IconeEstoque className="opacity-65" />} />
      <CardHeader>
        <h2 id="estoque" className={cn(
          "text-sm leading-4 text-muted-foreground lg:font-semibold",
          critico ? "lg:text-error" : "lg:text-primary",
        )}>
          Previsão de fim do estoque
        </h2>
      </CardHeader>
      <CardContent className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:items-end lg:gap-3">
        <div className="min-w-0 space-y-1">
          <p className={cn(
            "font-semibold tracking-tight tabular-nums",
            previsao.horario ? "text-2xl/8 lg:text-4xl/10 2xl:text-5xl/12" : "text-xl/7 lg:text-2xl/8 2xl:text-3xl/9",
            esgotado && "text-error",
            previsao.duraAteOFim && "text-success",
          )}>
            {previsao.horario ? (
              <time dateTime={previsao.horario} className="flex flex-wrap items-baseline gap-x-2">
                {previsao.texto}
                {previsao.data && <span className="text-sm font-medium text-muted-foreground">{previsao.data}</span>}
              </time>
            ) : previsao.texto}
          </p>
          {kpis.fimPrevisto && !esgotado && <p className="text-xs text-muted-foreground">Ritmo dos últimos {JANELA_RITMO_MIN} min</p>}
          {progresso && <p className="text-xs text-muted-foreground">{progresso}</p>}
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className={cn("text-xs font-medium text-muted-foreground", critico && !esgotado && "text-error")}>
            {critico && !esgotado ? "Estoque baixo" : "Estoque restante"}
          </p>
          <p className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
            <strong className="text-lg/5 font-semibold lg:text-2xl/6">{num(kpis.estoqueRestanteL, 1)} L</strong>
            <span className="text-xs text-muted-foreground">de {num(kpis.estoqueLitros)} L</span>
          </p>
          <Progress
            value={percentual}
            aria-label="Percentual do estoque restante"
            className={cn(
              "[&_[data-slot=progress-indicator]]:transition-none [&_[data-slot=progress-track]]:h-1.5 lg:[&_[data-slot=progress-track]]:h-2",
              critico && "[&_[data-slot=progress-indicator]]:bg-error",
            )}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function AreaCerveja(props: AreaRevealShapeProps) {
  const id = useId();
  const chopp = `${id}-chopp`;
  const bolhas = `${id}-bolhas`;
  return (
    <>
      <defs>
        <linearGradient id={chopp} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffc750" stopOpacity={0.77} />
          <stop offset="44%" stopColor="#d98216" stopOpacity={0.56} />
          <stop offset="100%" stopColor="#a24a09" stopOpacity={0.24} />
        </linearGradient>
        <pattern id={bolhas} width={88} height={76} patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#ffe4a3" strokeWidth={0.9}>
            <circle cx={13} cy={23} r={2.2} opacity={0.4} />
            <circle cx={28} cy={57} r={3} opacity={0.27} />
            <circle cx={44} cy={14} r={1.4} opacity={0.54} />
            <circle cx={63} cy={44} r={2.5} opacity={0.34} />
            <circle cx={78} cy={65} r={1.6} opacity={0.43} />
            <circle cx={80} cy={25} r={1.2} opacity={0.36} />
          </g>
        </pattern>
      </defs>
      <AreaRevealShape {...props} fill={`url(#${chopp})`} fillOpacity={1} />
      <g pointerEvents="none" aria-hidden="true">
        <AreaRevealShape {...props} id={undefined} stroke="none" fill={`url(#${bolhas})`} fillOpacity={1} />
      </g>
    </>
  );
}

function Grafico({ dados }: { dados: Dashboard }) {
  const serie = dados.serie;
  const pontos = useMemo(() => {
    const primeiro = serie[0];
    if (!primeiro) return serie;
    const t = new Date(Date.parse(primeiro.t) - INTERVALO_SERIE_MIN * 60_000).toISOString();
    return [{ t, copos: 0, acumulado: 0, litros: 0 }, ...serie];
  }, [serie]);
  return (
    <Card
      role="region"
      aria-labelledby="consumo"
      className="min-w-0 gap-2 border border-border ring-0 [--card-spacing:--spacing(3.5)] sm:[--card-spacing:--spacing(4)]"
    >
      <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2">
        <h2 id="consumo" className="text-base font-semibold tracking-tight sm:text-lg">
          Consumo acumulado
        </h2>
        <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
          {num(dados.kpis.copos)} {dados.kpis.copos === 1 ? "copo no total" : "copos no total"}
        </p>
      </CardHeader>
      <CardContent className="min-w-0 pl-2 sm:pl-3">
        {pontos.length ? (
          <ChartContainer
            config={configuracaoGrafico}
            className="aspect-auto h-[220px] w-full rounded-md focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring xl:h-[245px] 2xl:h-[280px] [&_.recharts-area-curve]:drop-shadow-[0_1px_4px_rgba(245,184,46,0.55)]"
          >
            <AreaChart accessibilityLayer data={pontos} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="t"
                tickFormatter={hora}
                tick={{ fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={28}
                interval="preserveStartEnd"
                padding={{ left: 4, right: 4 }}
              />
              <YAxis
                width={43}
                allowDecimals={false}
                tickCount={5}
                tick={{ fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                tickMargin={5}
                tickFormatter={(valor: number) =>
                  valor >= 1000 ? Intl.NumberFormat("pt-BR", { notation: "compact" }).format(valor) : num(valor)
                }
              />
              <ChartTooltip
                isAnimationActive={false}
                content={<ChartTooltipContent labelFormatter={(valor) => hora(String(valor))} />}
              />
              <Area
                type="monotone"
                dataKey="acumulado"
                stroke="#fff1c7"
                strokeWidth={3}
                fill="var(--color-acumulado)"
                shape={AreaCerveja}
                dot={false}
                isAnimationActive="auto"
                animationDuration={380}
                animationMatchBy={acompanharHorario}
                activeDot={{ r: 4, fill: "#fff1c7", stroke: "var(--primary)" }}
              />
            </AreaChart>
          </ChartContainer>
        ) : (
          <Vazio>O gráfico aparece depois do primeiro registro.</Vazio>
        )}
      </CardContent>
    </Card>
  );
}

function CardInsights({ dados, headingId }: { dados: Dashboard; headingId: string }) {
  const { lider, areaMaisSedenta, embalado } = dados.destaques;
  const temDados = dados.kpis.copos > 0;

  return (
    <Card
      role="region"
      aria-labelledby={headingId}
      className="min-w-0 gap-2 border border-border bg-gradient-to-b from-white/[0.025] to-transparent ring-0 [--card-spacing:--spacing(4)]"
    >
      <CardHeader>
        <h2 id={headingId} className="text-base font-semibold tracking-tight">
          Insights gerados por IA*
        </h2>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between space-y-3">
        {temDados ? (
          <>
            <ul className="space-y-2.5">
              {lider && (
                <li className="flex items-center gap-3">
                  <IconeLider className="size-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Líder absoluto</p>
                    <p className="wrap-anywhere text-sm font-semibold text-foreground tabular-nums">
                      {lider.nome}, com {num(lider.copos)} {lider.copos === 1 ? "copo" : "copos"}
                    </p>
                  </div>
                </li>
              )}
              {areaMaisSedenta && (
                <li className="flex items-center gap-3">
                  <IconeAreaSedenta className="size-10 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Área mais sedenta (média por pessoa)</p>
                    <p className="wrap-anywhere text-sm font-semibold text-foreground tabular-nums">
                      {areaMaisSedenta.area}: {num(areaMaisSedenta.mediaPorPessoa, 1)} copos/pessoa
                    </p>
                  </div>
                </li>
              )}
              <li className="flex items-center gap-3">
                <IconeEmbalado className="size-10 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Mais embalado na última hora</p>
                  <p className="wrap-anywhere text-sm font-semibold text-foreground tabular-nums">
                    {embalado
                      ? `${embalado.nome}, ${num(embalado.naJanela)} ${embalado.naJanela === 1 ? "copo" : "copos"}`
                      : "Sem registros na última hora"}
                  </p>
                </div>
              </li>
            </ul>
            <p className="text-[11px] text-muted-foreground">*não, é só um sort() mesmo.</p>
          </>
        ) : (
          <Vazio>Os insights aparecem depois do primeiro registro.</Vazio>
        )}
      </CardContent>
    </Card>
  );
}

function RankingPessoas({
  dados,
  inicio = 0,
  limite = LIMITE_RANKING_MOBILE,
  meuId,
}: {
  dados: Dashboard["ranking"];
  inicio?: number;
  limite?: number;
  meuId?: string | null;
}) {
  const [expandido, setExpandido] = useState(false);
  const pessoas = dados.filter((pessoa) => pessoa.copos > 0).slice(inicio);
  if (!pessoas.length) return <Vazio>Nenhum participante registrou copos ainda.</Vazio>;

  return (
    <>
      <ol start={inicio + 1} className="space-y-1.5">
        {(expandido ? pessoas : pessoas.slice(0, limite)).map((pessoa, indice) => {
          const posicao = indice + inicio;
          const podio = posicao < 3;
          const souEu = Boolean(meuId && meuId === pessoa.id);
          const identidade = (
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <Retrato src={pessoa.foto} nome={pessoa.nome} />
              <div className="min-w-0">
                <p className="wrap-anywhere text-sm font-medium leading-tight">
                  {pessoa.nome}
                  {souEu && (
                    <span className="ml-1.5 inline-block rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-semibold text-primary uppercase">
                      você
                    </span>
                  )}
                </p>
                <p className="wrap-anywhere text-xs text-muted-foreground">{pessoa.area}</p>
              </div>
            </div>
          );

          return (
            <li
              key={pessoa.id}
              className={cn(
                "grid min-h-12 grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 py-1.5 sm:gap-2.5",
                posicao === 0 && "border border-primary/30 bg-primary/[0.11]",
                posicao === 1 && "border border-slate-300/20 bg-slate-300/[0.06]",
                posicao === 2 && "border border-amber-600/25 bg-amber-600/[0.08]",
                souEu && !podio && "border border-primary/35 bg-primary/[0.07]",
                !podio && !souEu && "border border-transparent border-b-border/60 rounded-none",
              )}
            >
              <MedalhaPosicao posicao={posicao + 1} />
              {pessoa.foto ? (
                <Link
                  href={`/linha-do-tempo#participante-${pessoa.id}`}
                  className="min-w-0 rounded-md hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {identidade}
                </Link>
              ) : (
                identidade
              )}
              <div className="text-right tabular-nums">
                <p className="text-sm font-semibold leading-tight">
                  {num(pessoa.copos)} <span className="sr-only">{pessoa.copos === 1 ? "copo" : "copos"}</span>
                </p>
                <p className="text-xs text-muted-foreground">{num(pessoa.litros, 1)} L</p>
              </div>
            </li>
          );
        })}
      </ol>
      {pessoas.length > limite && (
        <Button
          variant="ghost"
          size="touch"
          aria-expanded={expandido}
          onClick={() => setExpandido(!expandido)}
          className="mt-1 px-2"
        >
          {expandido ? "Ver menos pessoas" : `Ver todas as ${num(pessoas.length)} pessoas`}
        </Button>
      )}
    </>
  );
}

function RankingAreas({ dados }: { dados: Dashboard["areas"] }) {
  const [expandido, setExpandido] = useState(false);
  const areas = dados.filter((area) => area.copos > 0);
  if (!areas.length) return <Vazio>Nenhuma área registrou copos ainda.</Vazio>;

  return (
    <>
      <ol className="space-y-2.5">
        {(expandido ? areas : areas.slice(0, LIMITE_RANKING_MOBILE)).map((area) => (
          <li key={area.area} className="flex min-h-10 items-center gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="wrap-anywhere text-sm font-medium">{area.area}</p>
                <p className="shrink-0 text-sm font-semibold tabular-nums">
                  {num(area.copos)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    {area.copos === 1 ? "copo" : "copos"}
                  </span>
                </p>
              </div>
              <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-background/80 ring-1 ring-inset ring-white/[0.06]">
                <div
                  className="h-full rounded-full border border-primary/40 bg-gradient-to-r from-[#b45309] via-[#d97706] to-[#f5b82e] shadow-[0_0_12px_-2px_rgba(245,184,46,0.45)]"
                  style={{ width: `${(area.copos / areas[0].copos) * 100}%` }}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
      {areas.length > LIMITE_RANKING_MOBILE && (
        <Button
          variant="ghost"
          size="touch"
          aria-expanded={expandido}
          onClick={() => setExpandido(!expandido)}
          className="mt-1 px-2"
        >
          {expandido ? "Ver menos áreas" : `Ver todas as ${num(areas.length)} áreas`}
        </Button>
      )}
    </>
  );
}

function Retrato({ src, nome, className }: { src: string | null; nome: string; className?: string }) {
  return (
    <Avatar aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      {src && <AvatarImage src={src} alt="" loading="lazy" />}
      <AvatarFallback className="bg-secondary text-xs font-medium text-foreground">
        {nome
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((parte) => parte[0]?.toUpperCase())
          .join("") || "?"}
      </AvatarFallback>
    </Avatar>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return (
    <Empty className="min-h-28 border-0 p-4 md:p-4">
      <EmptyHeader>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
