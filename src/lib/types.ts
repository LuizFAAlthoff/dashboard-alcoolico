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
  criadoEm: string; // ISO
};

export type Ajustes = {
  copoMl: number;
  estoqueLitros: number;
};
