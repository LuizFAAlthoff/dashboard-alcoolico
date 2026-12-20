"use client";

import type { ReactNode } from "react";
import { IconeCopos, IconeTime, IconeTimePorPessoa, IconeUltimaHora } from "@/components/IconesChopp";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { num } from "@/lib/cliente";
import type { Dashboard } from "@/lib/stats";

type Resposta = { destaque: string; detalhe: string } | null;
type Pergunta = { id: string; texto: string; icone: ReactNode; responder: (dados: Dashboard) => Resposta; semResposta: string };

const copos = (n: number) => `${num(n)} ${n === 1 ? "copo" : "copos"}`;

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
      time ? { destaque: time.area, detalhe: `${num(time.mediaPorPessoa, 1)} ${Math.round(time.mediaPorPessoa * 10) === 10 ? "copo" : "copos"} por pessoa` } : null,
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
  return (
    <Card role="region" aria-labelledby={headingId} className="min-w-0 gap-2 border border-border bg-card ring-0">
      <CardHeader>
        <h2 id={headingId} className="text-base font-semibold tracking-tight">Perguntas temáticas</h2>
      </CardHeader>
      <CardContent>
        <dl className="divide-y divide-border">
          {PERGUNTAS.map((pergunta) => {
            const resposta = pergunta.responder(dados);
            return (
              <div key={pergunta.id} className="relative py-1.5 pl-9 first:pt-0 last:pb-0">
                <dt className="text-xs leading-4 text-muted-foreground">
                  <span aria-hidden="true" className="absolute top-1/2 left-0 -translate-y-1/2 [&_svg]:size-7">{pergunta.icone}</span>
                  {pergunta.texto}
                </dt>
                <dd className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  {resposta ? (
                    <>
                      <strong className="wrap-anywhere font-display text-sm leading-5 font-bold tracking-tight">{resposta.destaque}</strong>
                      <span className="text-xs leading-4 text-muted-foreground tabular-nums">{resposta.detalhe}</span>
                    </>
                  ) : (
                    <span className="text-xs leading-4 text-muted-foreground">{pergunta.semResposta}</span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </CardContent>
    </Card>
  );
}
