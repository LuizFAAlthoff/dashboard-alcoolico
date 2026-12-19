"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { IconeCopos, IconeTime, IconeTimePorPessoa, IconeUltimaHora } from "@/components/IconesChopp";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { num } from "@/lib/cliente";
import type { Dashboard } from "@/lib/stats";
import { cn } from "@/lib/utils";

type Resposta = { destaque: string; detalhe: string } | null;
type Pergunta = { id: string; texto: string; icone: ReactNode; responder: (dados: Dashboard) => Resposta; semResposta: string };

const copos = (n: number) => `${num(n)} ${n === 1 ? "copo" : "copos"}`;

/** Perguntas temáticas: a pessoa escolhe a pergunta e o painel responde com o dado. */
const PERGUNTAS: Pergunta[] = [
  {
    id: "pessoa-total",
    texto: "Quem bebeu mais na festa?",
    icone: <IconeCopos />,
    responder: ({ ranking }) => {
      const lider = ranking.find((p) => p.copos > 0);
      return lider ? { destaque: lider.nome, detalhe: `${copos(lider.copos)} · ${num(lider.litros, 1)} L` } : null;
    },
    semResposta: "Ninguém registrou copos ainda.",
  },
  {
    id: "time-total",
    texto: "Qual time bebeu mais?",
    icone: <IconeTime />,
    responder: ({ areas }) => {
      const time = areas.find((a) => a.copos > 0);
      return time ? { destaque: time.area, detalhe: `${copos(time.copos)} · ${num(time.litros, 1)} L` } : null;
    },
    semResposta: "Nenhum time registrou copos ainda.",
  },
  {
    id: "time-media",
    texto: "Qual time bebeu mais por pessoa?",
    icone: <IconeTimePorPessoa />,
    responder: ({ destaques: { areaMaisSedenta: time } }) =>
      time ? { destaque: time.area, detalhe: `${num(time.mediaPorPessoa, 1)} copos por pessoa` } : null,
    semResposta: "Nenhum time registrou copos ainda.",
  },
  {
    id: "ultima-hora",
    texto: "Quem mais bebeu na última hora?",
    icone: <IconeUltimaHora />,
    responder: ({ destaques: { embalado } }) =>
      embalado ? { destaque: embalado.nome, detalhe: `${copos(embalado.naJanela)} na última hora` } : null,
    semResposta: "Ninguém registrou copos na última hora.",
  },
];

export function PerguntasTematicas({ dados, headingId }: { dados: Dashboard; headingId: string }) {
  const [id, setId] = useState(PERGUNTAS[0].id);
  const pergunta = PERGUNTAS.find((p) => p.id === id) ?? PERGUNTAS[0];
  const resposta = pergunta.responder(dados);
  const seletorId = `${headingId}-pergunta`;

  return (
    <Card role="region" aria-labelledby={headingId} className="min-w-0 gap-3 border border-border bg-card ring-0 [--card-spacing:--spacing(4)]">
      <CardHeader>
        <h2 id={headingId} className="text-base font-semibold tracking-tight">Perguntas temáticas</h2>
      </CardHeader>
      <CardContent className="grid flex-1 grid-cols-1 content-center items-center gap-3 min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-1! lg:gap-4">
        <label htmlFor={seletorId} className="sr-only">Escolha uma pergunta</label>
        <Select.Root<string> value={id} onValueChange={(valor) => valor && setId(valor)}>
          <Select.Trigger
            id={seletorId}
            className={cn(
              "flex min-h-14 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-card py-2 pr-2 pl-3 text-left text-sm/5 font-medium outline-none transition-colors select-none",
              "hover:border-cerveja focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:border-ring",
            )}
          >
            <Select.Value className="min-w-0">{() => pergunta.texto}</Select.Value>
            <Select.Icon className="shrink-0 text-muted-foreground transition-transform data-popup-open:rotate-180 motion-reduce:transition-none">
              <ChevronDown className="size-5" aria-hidden="true" />
            </Select.Icon>
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false} sideOffset={6} className="isolate z-50 outline-none">
              <Select.Popup
                className={cn(
                  "w-[17.5rem] min-w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none",
                  "transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 motion-reduce:transition-none",
                )}
              >
                <Select.List className="max-h-[min(22rem,var(--available-height))] overflow-y-auto overscroll-contain p-1">
                  {PERGUNTAS.map((p) => (
                    <Select.Item
                      key={p.id}
                      value={p.id}
                      className="flex min-h-11 cursor-default items-center justify-between gap-2 rounded-md px-3 py-2 text-sm outline-none select-none data-highlighted:bg-areia data-selected:font-semibold"
                    >
                      <Select.ItemText>{p.texto}</Select.ItemText>
                      <Select.ItemIndicator className="text-primary">
                        <Check className="size-4" aria-hidden="true" />
                      </Select.ItemIndicator>
                    </Select.Item>
                  ))}
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>

        <div aria-live="polite" className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="shrink-0 [&_svg]:size-9">{pergunta.icone}</span>
          {resposta ? (
            <div className="min-w-0">
              <p className="font-display text-base/5 font-bold tracking-tight text-balance">{resposta.destaque}</p>
              <p className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">{resposta.detalhe}</p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{pergunta.semResposta}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
