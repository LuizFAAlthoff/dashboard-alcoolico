import { chaveArea } from "./stats";

/**
 * Equipes aceitas no cadastro e na edição de perfil. A lista é fechada para que
 * a mesma equipe não apareça com grafias diferentes no ranking por área.
 */
export const EQUIPES = [
  "3 Lírios",
  "Analistas de Dados",
  "Design",
  "Economia",
  "Engenharia de Dados",
  "Financeiro",
  "Gestão de Projetos",
  "Tecnologia",
  "Vendas",
  "Outro",
] as const;

export type Equipe = (typeof EQUIPES)[number];

const PORCHAVE = new Map<string, Equipe>(EQUIPES.map((e) => [chaveArea(e), e]));

/** Devolve o nome oficial da equipe (ignorando acentos e maiúsculas) ou null se não estiver na lista. */
export function equipeOficial(valor: unknown): Equipe | null {
  if (typeof valor !== "string") return null;
  return PORCHAVE.get(chaveArea(valor)) ?? null;
}
