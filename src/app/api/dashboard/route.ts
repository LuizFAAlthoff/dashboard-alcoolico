import { comAcessoEvento } from "@/lib/api";
import { db } from "@/lib/db";
import { calcularDashboard } from "@/lib/stats";

async function _GET() {
  const [{ participantes, copos }, ajustes] = await Promise.all([db.tudo(), db.ajustes()]);
  return Response.json(calcularDashboard(participantes, copos, ajustes), {
    headers: { "Cache-Control": "no-store" },
  });
}

export const GET = comAcessoEvento(_GET);
