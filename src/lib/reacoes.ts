import type { TipoReacao } from "./types";

export const REACOES: readonly { tipo: TipoReacao; label: string }[] = [
  { tipo: "saude", label: "Saúde!" },
  { tipo: "gelada", label: "Trincando" },
  { tipo: "fogo", label: "Embalado" },
  { tipo: "coroa", label: "Lenda" },
  { tipo: "risada", label: "Kkkk" },
  { tipo: "sino", label: "Mais uma!" },
] as const;

export const EMOJIS_REACAO: readonly TipoReacao[] = REACOES.map((r) => r.tipo);

export function ehTipoReacao(valor: string): valor is TipoReacao {
  return EMOJIS_REACAO.includes(valor as TipoReacao);
}

export function contagensVazias(): Record<TipoReacao, number> {
  return {
    saude: 0,
    gelada: 0,
    fogo: 0,
    coroa: 0,
    risada: 0,
    sino: 0,
  };
}
