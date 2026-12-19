// Configurações gerais da brincadeira. Os valores de estoque e tamanho do copo
// podem ser alterados na página /admin durante a festa.

export const HORARIO_FESTA = {
  inicio: "2026-12-20T11:30:00-03:00",
  fim: "2026-12-20T18:00:00-03:00",
  fuso: "America/Sao_Paulo",
} as const;

export const DEFAULTS = {
  /** Volume de um copo, em mililitros. */
  copoMl: 300,
  /** Estoque inicial de cerveja, em litros (para a "previsão" de fim do barril). */
  estoqueLitros: 50,
  reservaLiberada: false,
  /** Janela da contagem do consumo esperado; o admin pode alterar. */
  inicioContagem: HORARIO_FESTA.inicio as string,
  fimContagem: HORARIO_FESTA.fim as string,
};

export const RESERVA_LITROS = 30;
export const MAX_COPO_PADRAO_ML = 2000;

export const NIVEIS_COPO = {
  meio: { rotulo: "Meio cheio", fator: 0.5 },
  normal: { rotulo: "Normal", fator: 1 },
  super: { rotulo: "Super cheio", fator: 1.25 },
} as const;

export type NivelCopo = keyof typeof NIVEIS_COPO;

export function estimarVolume(copoMl: number, nivel: NivelCopo) {
  return Math.max(1, Math.round(copoMl * NIVEIS_COPO[nivel].fator));
}

export const MAX_VOLUME_REGISTRO_ML = estimarVolume(MAX_COPO_PADRAO_ML, "super");

/** Intervalo mínimo entre dois copos da mesma pessoa (evita clique duplo). */
export const COOLDOWN_SEGUNDOS = 45;

/** Janela usada para calcular o "ritmo atual" (copos por hora). */
export const JANELA_RITMO_MIN = 60;
export const MIN_REGISTROS_PREVISAO = 5;
export const INTERVALO_SERIE_MIN = 15;

/** Senha do /admin. Em produção, defina ADMIN_KEY nas variáveis de ambiente. */
export function adminKey(): string | null {
  if (process.env.ADMIN_KEY) return process.env.ADMIN_KEY;
  if (process.env.NODE_ENV !== "production") return "cerveja";
  return null;
}
