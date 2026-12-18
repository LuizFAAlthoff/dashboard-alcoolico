import { comErros } from "@/lib/api";
import { adminKey } from "@/lib/config";
import { db } from "@/lib/db";
import { apagarFotos } from "@/lib/fotos";
import { agendarNotificacao } from "@/lib/notificacoes";

async function _POST(req: Request) {
  const chave = adminKey();
  if (!chave) return Response.json({ erro: "Defina ADMIN_KEY nas variáveis de ambiente." }, { status: 503 });
  if (req.headers.get("x-admin-key") !== chave) return Response.json({ erro: "Senha incorreta." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  switch (body.acao) {
    case "verificar":
    case "listar": {
      const [{ participantes, copos }, ajustes] = await Promise.all([db.tudo(), db.ajustes()]);
      const nome = new Map(participantes.map((p) => [p.id, `${p.nome} (${p.area})`]));
      return Response.json({
        ajustes,
        participantes: participantes.length,
        copos: copos
          .slice()
          .reverse()
          .map((c) => ({ ...c, nome: nome.get(c.participanteId) ?? "?", foto: c.foto ? `/api/fotos/${c.foto}` : null })),
      });
    }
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
