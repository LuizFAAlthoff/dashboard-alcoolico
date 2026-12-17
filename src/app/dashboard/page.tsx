"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "@/lib/stats";
import { hora, num, useToken } from "@/lib/cliente";
import { QrEntrada, useUrlEntrada } from "@/components/QrEntrada";

// Cor das marcas dos gráficos: âmbar validado para o fundo escuro do painel (L 0.48–0.70).
const COR_SERIE = "#c88a1a";
const COR_GRADE = "#252b38";
const COR_EIXO = "#8b93a7";
const ATUALIZAR_MS = 5000;

export default function Painel() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [offline, setOffline] = useState(false);
  const urlEntrada = useUrlEntrada();
  const token = useToken();

  useEffect(() => {
    let ativo = true;
    const buscar = async () => {
      try {
        const r = await fetch("/api/dashboard", { cache: "no-store" });
        if (!r.ok) throw new Error();
        const dados = await r.json();
        if (ativo) {
          setD(dados);
          setOffline(false);
        }
      } catch {
        if (ativo) setOffline(true);
      }
    };
    buscar();
    const id = setInterval(buscar, ATUALIZAR_MS);
    return () => {
      ativo = false;
      clearInterval(id);
    };
  }, []);

  if (!d) return <main className="flex flex-1 items-center justify-center text-suave">Carregando o ETL...</main>;

  const { kpis, destaques } = d;
  const pctEstoque = kpis.estoqueLitros > 0 ? kpis.estoqueRestanteL / kpis.estoqueLitros : 0;

  return (
    <main className={`grid min-h-screen grid-cols-12 gap-4 p-5 ${token ? "pb-28 xl:pb-5" : ""} xl:h-screen xl:grid-rows-[auto_auto_minmax(0,1fr)_minmax(0,1fr)_auto]`}>
      {/* Cabeçalho */}
      <header className="col-span-12 flex items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Dashboard Alcoólico <span className="text-cerveja">🍺</span>
          </h1>
          <p className="text-suave">
            Business Intelligence aplicado à confraternização ·{" "}
            <span className={offline ? "text-red-400" : "text-emerald-400"}>
              ● {offline ? "reconectando..." : `ao vivo, atualizado às ${hora(d.agora)}`}
            </span>
          </p>
        </div>
        <div className="hidden items-center gap-4 rounded-2xl border border-borda bg-painel p-3 md:flex">
          <div className="text-right">
            <p className="font-semibold">Entre na base de dados</p>
            <p className="text-sm text-suave">Aponte a câmera do celular</p>
            <p className="font-mono text-xs text-suave">{urlEntrada}</p>
          </div>
          <QrEntrada tamanho={88} className="rounded-md" />
        </div>
      </header>

      {/* KPIs */}
      <section className="col-span-12 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Kpi rotulo="Copos registrados" valor={num(kpis.copos)} />
        <Kpi rotulo="Litros consumidos" valor={num(kpis.litros, 1)} sufixo="L" />
        <Kpi rotulo="Ritmo atual" valor={num(kpis.ritmoHora, 0)} sufixo="copos/h" detalhe="última hora" />
        <Kpi rotulo="Média por bebedor" valor={num(kpis.mediaPorPessoa, 1)} sufixo="copos" />
        <Kpi
          rotulo="Participantes"
          valor={num(kpis.participantes)}
          detalhe={`${kpis.ativos} ${kpis.ativos === 1 ? "ativo" : "ativos"} na última hora`}
        />
        <Kpi
          rotulo="Previsão de fim do estoque"
          valor={kpis.fimPrevisto ? hora(kpis.fimPrevisto) : kpis.estoqueRestanteL <= 0 ? "Acabou 😱" : "—"}
          detalhe={`${num(kpis.estoqueRestanteL, 0)} de ${num(kpis.estoqueLitros, 0)} L restantes`}
          barra={pctEstoque}
        />
      </section>

      {/* Consumo ao longo da noite */}
      <Card titulo="Consumo acumulado ao longo da noite" className="col-span-12 xl:col-span-8 xl:row-span-1">
        {d.serie.length ? (
          <ResponsiveContainer width="100%" height="100%" minHeight={220}>
            <AreaChart data={d.serie} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
              <defs>
                <linearGradient id="preenchimento" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COR_SERIE} stopOpacity={0.45} />
                  <stop offset="100%" stopColor={COR_SERIE} stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={COR_GRADE} vertical={false} />
              <XAxis
                dataKey="t"
                tickFormatter={hora}
                stroke={COR_EIXO}
                tickLine={false}
                axisLine={false}
                minTickGap={40}
              />
              <YAxis stroke={COR_EIXO} tickLine={false} axisLine={false} allowDecimals={false} width={48} />
              <Tooltip
                cursor={{ stroke: COR_EIXO, strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  const p = payload?.[0]?.payload as Dashboard["serie"][number] | undefined;
                  if (!active || !p) return null;
                  return (
                    <Dica>
                      <p className="text-lg font-semibold tabular">{num(p.acumulado)} copos</p>
                      <p className="text-suave">
                        {num(p.litros, 1)} L · +{p.copos} entre {hora(p.t)} e{" "}
                        {hora(new Date(new Date(p.t).getTime() + 15 * 60_000).toISOString())}
                      </p>
                    </Dica>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="acumulado"
                stroke={COR_SERIE}
                strokeWidth={2}
                fill="url(#preenchimento)"
                isAnimationActive={false}
                activeDot={{ r: 5, stroke: "#141821", strokeWidth: 2, fill: COR_SERIE }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <Vazio>O gráfico começa no primeiro copo registrado.</Vazio>
        )}
      </Card>

      {/* Ranking individual */}
      <Card titulo="Ranking individual" className="col-span-12 xl:col-span-4 xl:row-span-2">
        <ol className="h-full space-y-1.5 overflow-hidden">
          {d.ranking
            .filter((r) => r.copos > 0)
            .slice(0, 12)
            .map((r, i) => (
              <li key={r.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 odd:bg-white/[0.02]">
                <span className="w-7 text-center text-lg font-bold tabular text-suave">
                  {["🥇", "🥈", "🥉"][i] ?? i + 1}
                </span>
                <Avatar src={r.foto} nome={r.nome} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.nome}</p>
                  <p className="truncate text-xs text-suave">{r.area}</p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold tabular">{r.copos}</p>
                  <p className="text-xs text-suave tabular">{num(r.litros, 1)} L</p>
                </div>
              </li>
            ))}
          {!d.ranking.some((r) => r.copos > 0) && <Vazio>Ninguém bebeu ainda. Sério?</Vazio>}
        </ol>
      </Card>

      {/* Por área */}
      <Card titulo="Copos por área" className="col-span-12 md:col-span-6 xl:col-span-4">
        {d.areas.some((a) => a.copos > 0) ? (
          <ResponsiveContainer width="100%" height="100%" minHeight={200}>
            <BarChart
              data={d.areas.slice(0, 7)}
              layout="vertical"
              margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
              barCategoryGap={4}
            >
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="area"
                stroke={COR_EIXO}
                tickLine={false}
                axisLine={false}
                width={130}
                tick={{ fontSize: 13 }}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
                content={({ active, payload }) => {
                  const a = payload?.[0]?.payload as Dashboard["areas"][number] | undefined;
                  if (!active || !a) return null;
                  return (
                    <Dica>
                      <p className="text-lg font-semibold tabular">{a.copos} copos</p>
                      <p className="text-suave">
                        {a.area} · {a.pessoas} {a.pessoas === 1 ? "pessoa" : "pessoas"} ·{" "}
                        {num(a.mediaPorPessoa, 1)} por pessoa
                      </p>
                    </Dica>
                  );
                }}
              />
              <Bar dataKey="copos" fill={COR_SERIE} radius={[0, 4, 4, 0]} isAnimationActive={false} maxBarSize={28}>
                <LabelList dataKey="copos" position="right" fill="#e8eaf0" fontSize={13} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <Vazio>Aguardando a primeira área entrar no jogo.</Vazio>
        )}
      </Card>

      {/* Destaques */}
      <Card titulo="Insights gerados por IA*" className="col-span-12 md:col-span-6 xl:col-span-4">
        <div className="flex h-full flex-col justify-between gap-3">
          <Destaque
            emoji="👑"
            titulo="Líder absoluto"
            texto={destaques.lider ? `${destaques.lider.nome}, com ${destaques.lider.copos} copos` : "Vaga em aberto"}
          />
          <Destaque
            emoji="🏢"
            titulo="Área mais sedenta (média por pessoa)"
            texto={
              destaques.areaMaisSedenta
                ? `${destaques.areaMaisSedenta.area}: ${num(destaques.areaMaisSedenta.mediaPorPessoa, 1)} copos/pessoa`
                : "Ainda sem dados"
            }
          />
          <Destaque
            emoji="🚀"
            titulo="Mais embalado na última hora"
            texto={
              destaques.embalado
                ? `${destaques.embalado.nome}, ${destaques.embalado.naJanela} ${destaques.embalado.naJanela === 1 ? "copo" : "copos"}`
                : "Todo mundo de boa"
            }
          />
          <p className="text-[11px] text-suave">*não, é só um sort() mesmo.</p>
        </div>
      </Card>

      <footer className="col-span-12 -mt-1 flex items-center justify-between text-xs text-suave">
        <FeedFotos feed={d.feed} />
        <span className="flex flex-none gap-4 pl-4">
          <Link href="/linha-do-tempo" className="hover:text-foreground">
            Linha do tempo
          </Link>
          <Link href="/qr" className="hover:text-foreground">
            QR para imprimir
          </Link>
        </span>
      </footer>

      {/* Quem está cadastrado neste aparelho (celular) ganha o atalho para registrar copo */}
      {token && (
        <Link
          href="/copo"
          className="fixed bottom-5 right-5 z-10 flex items-center gap-2 rounded-full bg-cerveja px-6 py-4 text-lg font-bold text-black shadow-[0_0_50px_-8px] shadow-cerveja/70 active:scale-95"
        >
          🍺 Peguei mais uma!
        </Link>
      )}
    </main>
  );
}

function FeedFotos({ feed }: { feed: Dashboard["feed"] }) {
  if (!feed.length) return <span />;
  return (
    <div className="flex min-w-0 items-center gap-3 overflow-hidden">
      <span className="flex-none font-medium uppercase tracking-wider">Últimos copos</span>
      {feed.slice(0, 10).map((f) => (
        <span key={f.id} className="flex flex-none items-center gap-2 rounded-full bg-painel py-1 pl-1 pr-3">
          <Avatar src={f.foto} nome={f.nome} className="size-7" />
          <span className="text-foreground">{f.nome.split(" ")[0]}</span>
          <span className="tabular">
            #{f.n} · {hora(f.criadoEm)}
          </span>
        </span>
      ))}
    </div>
  );
}

function Kpi({
  rotulo,
  valor,
  sufixo,
  detalhe,
  barra,
}: {
  rotulo: string;
  valor: string;
  sufixo?: string;
  detalhe?: string;
  barra?: number;
}) {
  return (
    <div className="flex flex-col justify-between gap-1 rounded-2xl border border-borda bg-painel p-4">
      <p className="text-sm text-suave">{rotulo}</p>
      <p className="tabular text-4xl font-bold tracking-tight">
        {valor}
        {sufixo && <span className="ml-1.5 text-base font-medium text-suave">{sufixo}</span>}
      </p>
      {barra !== undefined && (
        <div className="h-2 overflow-hidden rounded-full bg-borda" role="meter" aria-valuenow={Math.round(barra * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Estoque restante">
          <div className="h-full rounded-full" style={{ width: `${Math.round(barra * 100)}%`, background: COR_SERIE }} />
        </div>
      )}
      {detalhe && <p className="text-xs text-suave">{detalhe}</p>}
    </div>
  );
}

function Card({ titulo, className = "", children }: { titulo: string; className?: string; children?: React.ReactNode }) {
  return (
    <section className={`flex min-h-0 flex-col gap-3 rounded-2xl border border-borda bg-painel p-4 ${className}`}>
      <h2 className="text-sm font-medium uppercase tracking-wider text-suave">{titulo}</h2>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

function Destaque({ emoji, titulo, texto }: { emoji: string; titulo: string; texto: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-3xl">{emoji}</span>
      <div className="min-w-0">
        <p className="text-xs text-suave">{titulo}</p>
        <p className="truncate text-lg font-semibold">{texto}</p>
      </div>
    </div>
  );
}

function Avatar({ src, nome, className = "" }: { src: string | null; nome: string; className?: string }) {
  if (!src)
    return (
      <span className={`flex flex-none items-center justify-center rounded-full bg-borda font-bold ${className}`}>
        {nome.charAt(0).toUpperCase()}
      </span>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={nome} className={`flex-none rounded-full object-cover ${className}`} />;
}

function Dica({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-borda bg-[#0b0d12] px-3 py-2 text-sm shadow-xl">{children}</div>;
}

function Vazio({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full min-h-32 items-center justify-center text-center text-suave">{children}</div>;
}
