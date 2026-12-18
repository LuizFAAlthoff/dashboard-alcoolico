import { createHash } from "node:crypto";
import { recuperacaoValida } from "@/lib/acesso-evento";
import { comAcessoEvento, limparTexto } from "@/lib/api";
import { db } from "@/lib/db";

async function _POST(req: Request) {
  const body = await req.json().catch(() => null);
  const nome = limparTexto(body?.nome, 40);
  const area = limparTexto(body?.area, 40);

  if (nome.length < 2) return Response.json({ erro: "Informe seu nome." }, { status: 400 });
  if (area.length < 2) return Response.json({ erro: "Informe sua área ou time." }, { status: 400 });
  const recuperando = body?.acao === "recuperar" || Boolean(body?.codigo);
  if (recuperando && !limparTexto(body?.codigo, 48)) {
    return Response.json({ erro: "Informe o código de recuperação." }, { status: 400 });
  }

  const envio = req.headers.get("x-envio-id");
  if (envio !== null && !/^[0-9a-f]{32}$/.test(envio))
    return Response.json({ erro: "Identificador de cadastro inválido." }, { status: 400 });
  const tokenCadastro = envio ? createHash("sha256").update(`cadastro:${envio}`).digest("base64url") : undefined;
  let existente = await db.participantePorNomeArea(nome, area);
  if (!existente && !recuperando) {
    const p = await db.criarParticipante(nome, area, tokenCadastro);
    if (p) return Response.json({ token: p.token, participante: { id: p.id, nome: p.nome, area: p.area } });
    existente = await db.participantePorNomeArea(nome, area);
  }
  if (existente) {
    const autorizado = recuperando ? recuperacaoValida(existente.token, body.codigo) : existente.token === tokenCadastro;
    if (!autorizado) {
      return Response.json(
        {
          conflito: true,
          erro: recuperando ? "Código de recuperação incorreto." : "Já existe um perfil com esse nome e área.",
        },
        { status: 409 },
      );
    }
    return Response.json({
      token: existente.token,
      participante: { id: existente.id, nome: existente.nome, area: existente.area },
      retomado: true,
    });
  }

  if (recuperando) return Response.json({ erro: "Confira o nome e a área do seu perfil." }, { status: 404 });
  return Response.json({ erro: "Tente entrar novamente." }, { status: 409 });
}

export const POST = comAcessoEvento(_POST);
