import { comErros } from "@/lib/api";
import { COOLDOWN_SEGUNDOS } from "@/lib/config";
import { db } from "@/lib/db";
import { salvarFoto } from "@/lib/fotos";

const MAX_BYTES = 3 * 1024 * 1024;

async function _POST(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Cadastre-se primeiro." }, { status: 401 });

  const ultimo = await db.ultimoCopo(eu.id);
  if (ultimo) {
    const espera = COOLDOWN_SEGUNDOS - (Date.now() - new Date(ultimo.criadoEm).getTime()) / 1000;
    if (espera > 0)
      return Response.json(
        { erro: `Calma! Espere ${Math.ceil(espera)}s para registrar outro copo.` },
        { status: 429 },
      );
  }

  const form = await req.formData().catch(() => null);
  const foto = form?.get("foto");
  if (!(foto instanceof Blob) || foto.size === 0)
    return Response.json({ erro: "Cadê a selfie? Tire uma foto para registrar o copo." }, { status: 400 });
  if (foto.size > MAX_BYTES) return Response.json({ erro: "Foto grande demais." }, { status: 413 });
  if (foto.type && !foto.type.startsWith("image/"))
    return Response.json({ erro: "O arquivo precisa ser uma imagem." }, { status: 400 });

  const chave = await salvarFoto(foto);
  const copo = await db.registrarCopo(eu.id, chave);
  const { copos } = await db.tudo();
  const total = copos.filter((c) => c.participanteId === eu.id).length;
  return Response.json({ copo, total });
}

export const POST = comErros(_POST);
