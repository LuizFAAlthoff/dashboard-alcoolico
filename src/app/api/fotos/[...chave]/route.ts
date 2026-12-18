import { comAcessoEvento } from "@/lib/api";
import { lerFoto } from "@/lib/fotos";

async function _GET(_req: Request, ctx: RouteContext<"/api/fotos/[...chave]">) {
  const { chave } = await ctx.params;
  const dados = await lerFoto(chave.join("/"));
  if (!dados) return new Response("Não encontrada", { status: 404 });
  return new Response(dados, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
    },
  });
}

export const GET = comAcessoEvento(_GET);
