import sharp from "sharp";
import { temAcessoAdmin } from "@/lib/acesso-admin";
import { temAcessoEvento } from "@/lib/acesso-evento";
import { comErros } from "@/lib/api";
import { db } from "@/lib/db";
import { lerFoto } from "@/lib/fotos";
import { TAMANHOS_MINIATURA } from "@/lib/miniaturas";

const cachePrivado = { "Cache-Control": "private, no-store" };

async function _GET(req: Request, ctx: RouteContext<"/api/fotos/[...chave]">) {
  const acessoEvento = temAcessoEvento(req);
  const { chave } = await ctx.params;
  const caminho = chave.join("/");
  const fotoOculta = acessoEvento && await db.selfieOculta(caminho);
  const admin = (!acessoEvento || fotoOculta) && await temAcessoAdmin(req);
  if (!acessoEvento && !admin) {
    return Response.json({ erro: "Abra o convite da festa para ver as fotos." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  if (fotoOculta && !admin) {
    return new Response("Não encontrada", { status: 404, headers: cachePrivado });
  }
  const dados = await lerFoto(caminho);
  if (!dados) return new Response("Não encontrada", { status: 404, headers: cachePrivado });

  const tamanho = new URL(req.url).searchParams.get("tamanho");
  if (tamanho === "avatar" || tamanho === "feed") {
    const original = dados instanceof Uint8Array ? dados : new Uint8Array(await new Response(dados).arrayBuffer());
    const largura = TAMANHOS_MINIATURA[tamanho];
    const imagem = sharp(original, { limitInputPixels: 16_000_000 }).rotate();
    if (tamanho === "avatar") imagem.resize(largura, largura, { fit: "cover", withoutEnlargement: true });
    else imagem.resize({ width: largura, withoutEnlargement: true });
    const miniatura = await imagem.webp({ quality: 80 }).toBuffer().catch(() => null);
    if (miniatura) {
      return new Response(miniatura, { headers: { ...cachePrivado, "Content-Type": "image/webp" } });
    }
    return new Response(original, { headers: { ...cachePrivado, "Content-Type": "image/jpeg" } });
  }

  return new Response(dados, {
    headers: {
      "Content-Type": "image/jpeg",
      ...cachePrivado,
    },
  });
}

export const GET = comErros(_GET);
