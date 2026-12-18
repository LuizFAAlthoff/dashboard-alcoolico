export type Participante = {
  id: string;
  nome: string;
  area: string;
  criadoEm: string; // ISO
};

export type ParticipanteComToken = Participante & { token: string };

export type Copo = {
  id: string;
  participanteId: string;
  foto: string | null; // chave da foto (servida por /api/fotos/<chave>)
  legenda?: string | null;
  criadoEm: string; // ISO
};

export type Ajustes = {
  copoMl: number;
  estoqueLitros: number;
};

export type TipoReacao = "saude" | "gelada" | "fogo" | "coroa" | "risada" | "sino";

export type AlvoReacao = "copo" | "mensagem";

export type Reacao = {
  id: string;
  alvoTipo: AlvoReacao;
  alvoId: string;
  participanteId: string;
  emoji: TipoReacao;
  criadoEm: string; // ISO
};

export type MensagemFeed = {
  id: string;
  participanteId: string;
  texto: string;
  copoId?: string | null;
  criadoEm: string; // ISO
};
