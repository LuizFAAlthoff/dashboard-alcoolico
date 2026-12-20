import { comAcessoEvento } from "@/lib/api";
import { db } from "@/lib/db";
import { agendarLembrete } from "@/lib/notificacoes";
import { calcularDashboard, calcularSocial } from "@/lib/stats";

async function _GET() {
  const [{ participantes, copos, mensagens, reacoes }, ajustes] = await Promise.all([db.listarFeed(), db.ajustes()]);
  agendarLembrete(ajustes, copos);
  const painel = calcularDashboard(participantes, copos, ajustes, ajustes.encerradaEm ? Date.parse(ajustes.encerradaEm) : undefined);
  return Response.json({ ...painel, social: calcularSocial(participantes, copos, mensagens, reacoes) }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export const GET = comAcessoEvento(_GET);
