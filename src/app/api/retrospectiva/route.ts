import { comAcessoEvento } from "@/lib/api";
import { db } from "@/lib/db";
import { montarRetrospectiva } from "@/lib/retrospectiva";

export const GET = comAcessoEvento(async () => {
  const ajustes = await db.ajustes();
  const headers = { "Cache-Control": "no-store" };
  if (!ajustes.encerradaEm) {
    return Response.json({ erro: "A retrospectiva será liberada no encerramento da festa." }, { headers, status: 409 });
  }
  const { participantes, copos } = await db.tudo();
  return Response.json(montarRetrospectiva(participantes, copos, ajustes, ajustes.encerradaEm), { headers });
});
