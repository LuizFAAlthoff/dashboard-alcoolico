import { temSessaoAdmin } from "@/lib/acesso-admin";
import { temAcessoEvento } from "@/lib/acesso-evento";
import { comErros } from "@/lib/api";
import { lerFoto } from "@/lib/fotos";

async function _GET(req: Request, ctx: RouteContext<"/api/fotos/[...chave]">) {
  if (!temAcessoEvento(req) && !temSessaoAdmin(req)) {
    return Response.json({ erro: "Abra o convite da festa para ver as fotos." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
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

export const GET = comErros(_GET);
