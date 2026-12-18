import "server-only";
import { after } from "next/server";
import { sendNotification } from "web-push";
import { db } from "./db";
import type { InscricaoPush } from "./types";

export function configuracaoPush() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "https://github.com/LuizFAAlthoff/dashboard-alcoolico";
  return publicKey && privateKey ? { publicKey, privateKey, subject } : null;
}

export function endpointPushValido(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 4096) return false;
  try {
    const url = new URL(endpoint);
    const host = url.hostname;
    return endpoint === url.href && url.protocol === "https:" && !url.port && !url.username && !url.password && !url.hash &&
      (host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com" ||
        host === "web.push.apple.com" || host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

type Aviso = { titulo: string; mensagem: string; destino: "/feed" | "/dashboard"; tag: string };
type EventoPush = { tipo: "recado" | "comentario" | "selfie"; id: string; autor: string };

const tituloEvento = { recado: "Novo recado no feed", comentario: "Novo comentário no feed", selfie: "Nova selfie no feed" };

async function entregar(
  inscricao: InscricaoPush,
  aviso: Aviso,
  vapidDetails: NonNullable<ReturnType<typeof configuracaoPush>>,
) {
  if (!endpointPushValido(inscricao.endpoint)) return;
  try {
    await sendNotification(inscricao, JSON.stringify(aviso), {
      vapidDetails, TTL: 300, timeout: 4000,
    });
  } catch (erro) {
    const status = (erro as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      await db.apagarInscricaoPush(inscricao.endpoint, inscricao.participanteId, inscricao.keys.auth);
    } else {
      console.warn("[notificações] envio indisponível", status ?? "timeout ou erro de conexão");
    }
  }
}

export function agendarNotificacao(evento?: EventoPush, verificarLider = false) {
  const vapid = configuracaoPush();
  if (!vapid) return;
  after(async () => {
    const [inscricoes, mudouLider] = await Promise.all([
      db.listarInscricoesPush(),
      verificarLider ? db.registrarLiderPush() : false,
    ]);
    const aviso: Aviso | null = evento ? {
      titulo: tituloEvento[evento.tipo],
      mensagem: "Abra o CHOPP BI para acompanhar a festa.",
      destino: "/feed",
      tag: `${evento.tipo}-${evento.id}`,
    } : null;
    const lideranca: Aviso = {
      titulo: "A liderança mudou",
      mensagem: "Veja o ranking geral da festa no painel.",
      destino: "/dashboard",
      tag: "lideranca-geral",
    };
    for (let indice = 0; indice < inscricoes.length; indice += 25) {
      const lote = inscricoes.slice(indice, indice + 25);
      await Promise.allSettled(lote.flatMap((inscricao) => [
        ...(aviso && inscricao.participanteId !== evento?.autor ? [entregar(inscricao, aviso, vapid)] : []),
        ...(mudouLider ? [entregar(inscricao, lideranca, vapid)] : []),
      ]));
    }
  });
}
