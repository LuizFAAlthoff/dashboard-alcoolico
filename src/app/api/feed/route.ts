import { comAcessoEvento } from "@/lib/api";
import { db } from "@/lib/db";
import { calcularFeed } from "@/lib/stats";

async function _GET(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const [eu, dados, ajustes] = await Promise.all([
    token ? db.participantePorToken(token) : Promise.resolve(null),
    db.listarFeed(),
    db.ajustes(),
  ]);
  return Response.json(
    { ...calcularFeed(dados.participantes, dados.copos, dados.mensagens, dados.reacoes, eu?.id ?? null), encerradaEm: ajustes.encerradaEm },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export const GET = comAcessoEvento(_GET);
