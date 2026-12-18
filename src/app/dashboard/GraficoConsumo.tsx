"use client";

import { useId, useMemo } from "react";
import { Area, AreaChart, AreaRevealShape, CartesianGrid, matchByDataKey, XAxis, YAxis, type AreaRevealShapeProps } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { hora, num } from "@/lib/cliente";
import { INTERVALO_SERIE_MIN } from "@/lib/config";
import type { Dashboard } from "@/lib/stats";

const configuracaoGrafico = { acumulado: { label: "Copos", color: "var(--primary)" } };
const acompanharHorario = matchByDataKey("t");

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

export default function GraficoConsumo({ serie }: { serie: Dashboard["serie"] }) {
  const pontos = useMemo(() => {
    const primeiro = serie[0];
    if (!primeiro) return serie;
    const t = new Date(Date.parse(primeiro.t) - INTERVALO_SERIE_MIN * 60_000).toISOString();
    return [{ t, copos: 0, acumulado: 0, litros: 0 }, ...serie];
  }, [serie]);
  return (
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
  );
}
