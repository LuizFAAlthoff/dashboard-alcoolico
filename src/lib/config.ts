// Configurações gerais da brincadeira. Os valores de estoque e tamanho do copo
// podem ser alterados na página /admin durante a festa.

export const DEFAULTS = {
  /** Volume de um copo, em mililitros. */
  copoMl: 300,
  /** Estoque inicial de cerveja, em litros (para a "previsão" de fim do barril). */
  estoqueLitros: 100,
};

/** Intervalo mínimo entre dois copos da mesma pessoa (evita clique duplo). */
export const COOLDOWN_SEGUNDOS = 45;

/** Janela usada para calcular o "ritmo atual" (copos por hora). */
export const JANELA_RITMO_MIN = 60;

/** Senha do /admin. Em produção, defina ADMIN_KEY nas variáveis de ambiente. */
export function adminKey(): string | null {
  if (process.env.ADMIN_KEY) return process.env.ADMIN_KEY;
  if (process.env.NODE_ENV !== "production") return "cerveja";
  return null;
}
