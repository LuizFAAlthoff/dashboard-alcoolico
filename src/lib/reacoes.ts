import type { TipoReacao } from "./types";

// O feed oferece três reações. Os outros tipos continuam em TipoReacao para que
// reações antigas gravadas no banco não quebrem a leitura, mas não aparecem nem
// são aceitas pela API (que valida com ehTipoReacao, abaixo).
export const REACOES: readonly { tipo: TipoReacao; label: string }[] = [
  { tipo: "saude", label: "Saúde!" },
  { tipo: "risada", label: "Hahaha" },
  { tipo: "amei", label: "Amei" },
] as const;

/** Rótulos de todos os tipos, inclusive os que não são mais oferecidos (aparecem no arquivo de testes). */
export const ROTULOS_REACAO: Record<TipoReacao, string> = {
  saude: "Saúde!",
  gelada: "Trincando",
  fogo: "Embalado",
  coroa: "Lenda",
  risada: "Hahaha",
  sino: "Mais uma!",
  amei: "Amei",
};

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
    amei: 0,
  };
}
