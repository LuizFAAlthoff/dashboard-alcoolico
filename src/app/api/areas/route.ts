import { comAcessoEvento } from "@/lib/api";
import { db } from "@/lib/db";
import { chaveArea } from "@/lib/stats";

/** Áreas já cadastradas, para sugerir no formulário e evitar grafias diferentes. */
async function _GET() {
  const { participantes } = await db.tudo();
  const contagem = new Map<string, Map<string, number>>();
  for (const p of participantes) {
    const k = chaveArea(p.area);
    const m = contagem.get(k) ?? new Map<string, number>();
    m.set(p.area, (m.get(p.area) ?? 0) + 1);
    contagem.set(k, m);
  }
  const areas = [...contagem.values()]
    .map((m) => [...m.entries()].sort((a, b) => b[1] - a[1])[0][0])
    .sort((a, b) => a.localeCompare(b));
  return Response.json(areas, { headers: { "Cache-Control": "no-store" } });
}

export const GET = comAcessoEvento(_GET);
