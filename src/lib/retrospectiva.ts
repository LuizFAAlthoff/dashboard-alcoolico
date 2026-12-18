import { calcularDashboard, calcularLinhaDoTempo } from "./stats";
import type { Ajustes, Copo, Participante } from "./types";

export type Retrospectiva = ReturnType<typeof montarRetrospectiva>;

export function montarRetrospectiva(
  participantes: Participante[],
  copos: Copo[],
  ajustes: Ajustes,
  encerradaEm: string | null,
) {
  const painel = calcularDashboard(participantes, copos, ajustes, encerradaEm ? Date.parse(encerradaEm) : Date.now());
  const fotos = calcularLinhaDoTempo(participantes, copos).flatMap(({ nome, area, fotos }) =>
    fotos.map((foto) => ({ ...foto, nome, area })),
  ).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id));
  return {
    encerradaEm,
    resumo: {
      copos: painel.kpis.copos,
      litros: painel.kpis.litros,
      participantes: painel.kpis.participantes,
    },
    fotos,
    podio: painel.ranking.filter((pessoa) => pessoa.copos > 0).slice(0, 3).map(({ id, nome, area, foto, copos }) => ({
      id, nome, area, foto, copos,
    })),
  };
}
