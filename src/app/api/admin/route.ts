import { NextResponse } from "next/server";
import { gravarSessaoAdmin, senhaAdminValida, temSessaoAdmin } from "@/lib/acesso-admin";
import { caminhoConvite, chaveEvento } from "@/lib/acesso-evento";
import { comErros } from "@/lib/api";
import { adminKey } from "@/lib/config";
import { db } from "@/lib/db";
import { apagarFotos } from "@/lib/fotos";
import { agendarNotificacao } from "@/lib/notificacoes";

async function listar() {
  const [{ participantes, copos, mensagens }, ajustes] = await Promise.all([db.listarFeed(), db.ajustes()]);
  const nomes = new Map(participantes.map((p) => [p.id, `${p.nome} (${p.area})`]));
  return NextResponse.json({
    ajustes,
    participantes: participantes.length,
    convite: caminhoConvite("/copo"),
    painel: chaveEvento() ? caminhoConvite("/dashboard") : "/dashboard",
    copos: copos.slice().reverse().map((c) => ({
      ...c, nome: nomes.get(c.participanteId) ?? "?", foto: c.foto ? `/api/fotos/${c.foto}` : null,
    })),
    mensagens: mensagens.slice().reverse().map((m) => ({
      id: m.id, nome: nomes.get(m.participanteId) ?? "?", texto: m.texto,
      copoId: m.copoId ?? null, criadoEm: m.criadoEm,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}

async function _POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ erro: "Origem inválida." }, { status: 403 });
  }
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ erro: "Envie os dados em JSON." }, { status: 415 });
  }
  const chave = adminKey();
  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ erro: "Ação desconhecida." }, { status: 400 });
  if (body.acao === "sair") return gravarSessaoAdmin(NextResponse.json({ ok: true }), req);
  if (!chave) return Response.json({ erro: "A organização precisa configurar a senha de administração." }, { status: 503 });
  if (body.acao === "entrar") {
    if (!senhaAdminValida(chave, body.senha)) return Response.json({ erro: "Senha incorreta." }, { status: 401 });
    return gravarSessaoAdmin(await listar(), req, chave);
  }
  if (!temSessaoAdmin(req, chave) && !senhaAdminValida(chave, req.headers.get("x-admin-key"))) {
    return Response.json({ erro: "Entre na administração para continuar." }, { status: 401 });
  }
  switch (body.acao) {
    case "verificar":
    case "listar":
      return listar();
    case "ajustes": {
      const copoMl = Number(body.copoMl);
      const estoqueLitros = Number(body.estoqueLitros);
      if (!(copoMl > 0 && copoMl <= 2000) || !(estoqueLitros >= 0 && estoqueLitros <= 100000))
        return Response.json({ erro: "Valores inválidos." }, { status: 400 });
      return Response.json({ ajustes: await db.salvarAjustes({ copoMl, estoqueLitros }) });
    }
    case "liberarReserva":
      return Response.json({ ajustes: await db.salvarAjustes({ reservaLiberada: true }) });
    case "apagarCopo": {
      const copo = await db.apagarCopo(String(body.id ?? ""));
      if (copo) agendarNotificacao(undefined, true);
      if (copo?.foto) await apagarFotos([copo.foto]);
      return Response.json({ ok: !!copo });
    }
    case "apagarMensagem":
      return Response.json({ ok: await db.apagarMensagem(String(body.id ?? "")) });
    case "apagarTudo": {
      if (body.confirmacao !== "APAGAR TUDO")
        return Response.json({ erro: "Digite APAGAR TUDO para confirmar." }, { status: 400 });
      const fotos = await db.apagarTudo();
      await apagarFotos(fotos);
      return Response.json({ ok: true, fotosApagadas: fotos.length });
    }
    default:
      return Response.json({ erro: "Ação desconhecida." }, { status: 400 });
  }
}

export const POST = comErros(_POST);
