import { db } from "@/lib/db";
import { calcularDashboard } from "@/lib/stats";

export async function GET() {
  const [{ participantes, copos }, ajustes] = await Promise.all([db.tudo(), db.ajustes()]);
  return Response.json(calcularDashboard(participantes, copos, ajustes), {
    headers: { "Cache-Control": "no-store" },
  });
}
