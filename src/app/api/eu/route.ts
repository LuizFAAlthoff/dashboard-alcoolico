import { comErros } from "@/lib/api";
import { db } from "@/lib/db";
import { calcularDashboard, chaveArea } from "@/lib/stats";

async function _GET(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Participante não encontrado." }, { status: 404 });

  const [{ participantes, copos }, ajustes] = await Promise.all([db.tudo(), db.ajustes()]);
  const painel = calcularDashboard(participantes, copos, ajustes);
  const idx = painel.ranking.findIndex((r) => r.id === eu.id);
  const minhaLinha = idx >= 0 ? painel.ranking[idx] : null;
  const posicao = minhaLinha && minhaLinha.copos > 0 ? idx + 1 : null;

  const areasComCopos = painel.areas.filter((a) => a.copos > 0);
  const minhaAreaChave = chaveArea(eu.area);
  const idxArea = areasComCopos.findIndex((a) => chaveArea(a.area) === minhaAreaChave);
  const posicaoArea = idxArea >= 0 ? idxArea + 1 : null;

  const meus = copos.filter((c) => c.participanteId === eu.id);
  return Response.json(
    {
      participante: eu,
      copos: meus.length,
      litros: minhaLinha?.litros ?? 0,
      posicao,
      posicaoArea,
      totalAreas: areasComCopos.length,
      ultimoCopo: meus.at(-1)?.criadoEm ?? null,
      fotos: meus.filter((c) => c.foto).slice(-6).map((c) => `/api/fotos/${c.foto}`),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export const GET = comErros(_GET);
