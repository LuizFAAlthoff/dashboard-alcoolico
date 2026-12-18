import { comErros } from "@/lib/api";
import { db } from "@/lib/db";

const limpar = (s: unknown, max: number) =>
  typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "";

async function _POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const nome = limpar(body.nome, 40);
  const area = limpar(body.area, 40);
  const continuar = Boolean(body.continuar);

  if (nome.length < 2) return Response.json({ erro: "Informe seu nome." }, { status: 400 });
  if (area.length < 2) return Response.json({ erro: "Informe sua área ou time." }, { status: 400 });

  const existente = await db.participantePorNomeArea(nome, area);
  if (existente) {
    if (!continuar) {
      const { copos } = await db.tudo();
      const meusCopos = copos.filter((c) => c.participanteId === existente.id).length;
      return Response.json(
        {
          conflito: true,
          erro: "Participante já cadastrado nesta área.",
          participante: { nome: existente.nome, area: existente.area, copos: meusCopos },
        },
        { status: 409 },
      );
    }
    return Response.json({
      token: existente.token,
      participante: { id: existente.id, nome: existente.nome, area: existente.area },
      retomado: true,
    });
  }

  const p = await db.criarParticipante(nome, area);
  return Response.json({ token: p.token, participante: { id: p.id, nome: p.nome, area: p.area } });
}

export const POST = comErros(_POST);
