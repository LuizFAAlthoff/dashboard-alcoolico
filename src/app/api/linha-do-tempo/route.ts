import { db } from "@/lib/db";
import { calcularLinhaDoTempo } from "@/lib/stats";

export async function GET() {
  const { participantes, copos } = await db.tudo();
  return Response.json(calcularLinhaDoTempo(participantes, copos), {
    headers: { "Cache-Control": "no-store" },
  });
}
