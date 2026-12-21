// Configurações gerais da brincadeira. Os valores de estoque e tamanho do copo
// podem ser alterados na página /admin durante a festa.

/**
 * O feed foi desativado depois da confraternização: a página e a API saem do ar e o vídeo da festa
 * ocupa o lugar dele. Para reativar, defina NEXT_PUBLIC_FEED_ATIVO=1 no build (os testes fazem isso).
 */
export const FEED_ATIVO = process.env.NEXT_PUBLIC_FEED_ATIVO === "1";

/** Vídeo de encerramento da Confra TDBusiness 2026 (arquivos em public/video). */
export const VIDEO_CONFRA = {
  src: "/video/confra-tdbusiness-2026.mp4",
  capa: "/video/confra-tdbusiness-2026-capa.jpg",
};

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

/** Limite para correções manuais de volume feitas pelo admin. */
export const MAX_VOLUME_REGISTRO_ML = Math.round(MAX_COPO_PADRAO_ML * 1.25);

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
