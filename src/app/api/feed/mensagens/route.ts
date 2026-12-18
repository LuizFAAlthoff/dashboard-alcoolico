import { comAcessoEvento, festaEncerrada } from "@/lib/api";
import { db } from "@/lib/db";
import { agendarNotificacao } from "@/lib/notificacoes";

const COOLDOWN_MENSAGEM_MS = 3000;

async function _POST(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Cadastre-se primeiro para participar do feed." }, { status: 401 });
  if ((await db.ajustes()).encerradaEm) return festaEncerrada();

  const corpo = await req.json().catch(() => null);
  const textoBruto = typeof corpo?.texto === "string" ? corpo.texto.trim() : "";
  if (textoBruto.length < 1 || textoBruto.length > 240) {
    return Response.json(
      { erro: "Escreva uma mensagem entre 1 e 240 caracteres." },
      { status: 400 },
    );
  }

  const copoId = typeof corpo?.copoId === "string" && corpo.copoId.trim() ? corpo.copoId.trim() : null;
  if (copoId && !(await db.existeAlvo("copo", copoId))) {
    return Response.json({ erro: "Este registro de copo não foi encontrado." }, { status: 404 });
  }

  const ultima = await db.ultimaMensagem(eu.id);
  if (ultima) {
    const restanteMs = COOLDOWN_MENSAGEM_MS - (Date.now() - Date.parse(ultima.criadoEm));
    if (restanteMs > 0) {
      const segundos = Math.max(1, Math.ceil(restanteMs / 1000));
      return Response.json(
        { erro: `Aguarde ${segundos} s para enviar outra mensagem.` },
        { status: 429, headers: { "Retry-After": String(segundos) } },
      );
    }
  }

  const mensagem = await db.criarMensagem(eu.id, textoBruto, copoId);
  if (!mensagem) return festaEncerrada();
  agendarNotificacao({ tipo: copoId ? "comentario" : "recado", id: mensagem.id, autor: eu.id });
  return Response.json(
    {
      mensagem: {
        id: mensagem.id,
        participanteId: mensagem.participanteId,
        nome: eu.nome,
        area: eu.area,
        texto: mensagem.texto,
        copoId: mensagem.copoId ?? null,
        criadoEm: mensagem.criadoEm,
      },
    },
    { status: 201 },
  );
}

export const POST = comAcessoEvento(_POST);
