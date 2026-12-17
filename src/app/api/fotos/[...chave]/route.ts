import { lerFoto } from "@/lib/fotos";

export async function GET(_req: Request, ctx: RouteContext<"/api/fotos/[...chave]">) {
  const { chave } = await ctx.params;
  const dados = await lerFoto(chave.join("/"));
  if (!dados) return new Response("Não encontrada", { status: 404 });
  return new Response(dados, {
    headers: {
      "Content-Type": "image/jpeg",
      // a chave é única e a foto nunca muda: pode guardar no navegador
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
