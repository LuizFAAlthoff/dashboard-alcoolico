import { comErros } from "@/lib/api";
import { COOLDOWN_SEGUNDOS } from "@/lib/config";
import { db } from "@/lib/db";
import { salvarFoto } from "@/lib/fotos";
import { calcularDashboard } from "@/lib/stats";

const MAX_BYTES = 3 * 1024 * 1024;

async function _POST(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Cadastre-se primeiro." }, { status: 401 });

  const ultimo = await db.ultimoCopo(eu.id);
  if (ultimo) {
    const espera = COOLDOWN_SEGUNDOS - (Date.now() - new Date(ultimo.criadoEm).getTime()) / 1000;
    if (espera > 0) {
      const segundos = Math.ceil(espera);
      return Response.json(
        { erro: `Espere ${segundos} s para registrar outro copo.` },
        { status: 429, headers: { "Retry-After": String(segundos) } },
      );
    }
  }

  const form = await req.formData().catch(() => null);
  const foto = form?.get("foto");
  if (!(foto instanceof Blob) || foto.size === 0)
    return Response.json({ erro: "Cadê a selfie? Tire uma foto para registrar o copo." }, { status: 400 });
  if (foto.size > MAX_BYTES) return Response.json({ erro: "Foto grande demais." }, { status: 413 });
  if (foto.type && !foto.type.startsWith("image/"))
    return Response.json({ erro: "O arquivo precisa ser uma imagem." }, { status: 400 });

  const legendaBruta = form?.get("legenda");
  let legenda: string | null = null;
  if (typeof legendaBruta === "string") {
    const limpa = legendaBruta.trim();
    if (limpa.length > 140) {
      return Response.json({ erro: "A legenda pode ter no máximo 140 caracteres." }, { status: 400 });
    }
    if (limpa.length > 0) legenda = limpa;
  }

  const chave = await salvarFoto(foto);
  const copo = await db.registrarCopo(eu.id, chave, legenda);
  const [{ participantes, copos }, ajustes] = await Promise.all([db.tudo(), db.ajustes()]);
  const painel = calcularDashboard(participantes, copos, ajustes);
  const total = copos.filter((c) => c.participanteId === eu.id).length;
  const idx = painel.ranking.findIndex((r) => r.id === eu.id);
  const posicao = idx >= 0 ? idx + 1 : 1;
  return Response.json({ copo, total, posicao });
}

export const POST = comErros(_POST);
