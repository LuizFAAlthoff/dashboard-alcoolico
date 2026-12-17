import { comErros } from "@/lib/api";
import { db } from "@/lib/db";

async function _GET(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Participante não encontrado." }, { status: 404 });
  const { copos } = await db.tudo();
  const meus = copos.filter((c) => c.participanteId === eu.id);
  return Response.json({
    participante: eu,
    copos: meus.length,
    ultimoCopo: meus.at(-1)?.criadoEm ?? null,
    fotos: meus.filter((c) => c.foto).slice(-6).map((c) => `/api/fotos/${c.foto}`),
  });
}

export const GET = comErros(_GET);
