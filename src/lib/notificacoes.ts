import "server-only";
import { after } from "next/server";
import { sendNotification } from "web-push";
import { RESERVA_LITROS } from "./config";
import { db } from "./db";
import { calcularRankingIndividual } from "./stats";
import type { Ajustes, Copo, InscricaoPush, Participante } from "./types";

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

type Aviso = { titulo: string; mensagem: string; destino: "/feed" | "/dashboard" | "/inicio" | "/retrospectiva"; tag: string };
type EventoPush = { tipo: "recado" | "comentario" | "selfie" | "foto"; id: string; autor: string };

const tituloEvento = { recado: "Novo recado no feed", comentario: "Novo comentário no feed", selfie: "Nova selfie no feed", foto: "Nova foto no feed" };

async function entregar(
  inscricao: InscricaoPush,
  aviso: Aviso,
  vapidDetails: NonNullable<ReturnType<typeof configuracaoPush>>,
) {
  if (!endpointPushValido(inscricao.endpoint)) return false;
  try {
    const retrospectiva = aviso.destino === "/retrospectiva";
    await sendNotification(inscricao, JSON.stringify(aviso), {
      vapidDetails, TTL: retrospectiva ? 86400 : 300, timeout: 4000,
      ...(retrospectiva && { topic: aviso.tag }),
    });
    return true;
  } catch (erro) {
    const status = (erro as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      await db.apagarInscricaoPush(inscricao.endpoint, inscricao.participanteId, inscricao.keys.auth);
    } else {
      console.warn("[notificações] envio indisponível", status ?? "timeout ou erro de conexão");
    }
    return false;
  }
}

export type EnvioRetrospectiva = { configurado: boolean; inscritos: number; enviados: number };

export async function avisarRetrospectiva(encerradaEm: string): Promise<EnvioRetrospectiva> {
  const vapid = configuracaoPush();
  if (!vapid) return { configurado: false, inscritos: 0, enviados: 0 };

  const inscricoes = await db.listarInscricoesPush();
  const aviso: Aviso = {
    titulo: "A retrospectiva do CHOPP BI chegou",
    mensagem: "Veja as selfies da festa, do primeiro copo aos créditos.",
    destino: "/retrospectiva",
    tag: `retrospectiva-${Date.parse(encerradaEm)}`,
  };
  let enviados = 0;
  for (let indice = 0; indice < inscricoes.length; indice += 25) {
    const lote = inscricoes.slice(indice, indice + 25);
    const resultados = await Promise.allSettled(lote.map((inscricao) => entregar(inscricao, aviso, vapid)));
    enviados += resultados.filter((r) => r.status === "fulfilled" && r.value).length;
  }
  return { configurado: true, inscritos: inscricoes.length, enviados };
}

/** Avisa todos os aparelhos inscritos quando a organização lança uma missão relâmpago. */
export function avisarMissao(texto: string, inicio: string) {
  const vapid = configuracaoPush();
  if (!vapid) return;
  const aviso: Aviso = { titulo: "Missão relâmpago!", mensagem: texto, destino: "/inicio", tag: `missao-${Date.parse(inicio)}` };
  after(async () => {
    const inscricoes = await db.listarInscricoesPush();
    for (let indice = 0; indice < inscricoes.length; indice += 25) {
      await Promise.allSettled(inscricoes.slice(indice, indice + 25).map((inscricao) => entregar(inscricao, aviso, vapid)));
    }
  });
}

const HORA_MS = 60 * 60 * 1000;

function primeiroNome(nome: string) {
  return nome.trim().split(/\s+/)[0] || nome;
}

function ordemRanking(participantes: Participante[], copos: Copo[], copoMl: number) {
  return calcularRankingIndividual(participantes, copos, copoMl).filter((pessoa) => pessoa.copos > 0);
}

/** Quem estava à frente de `autor` antes do copo `copoId` e ficou atrás depois. */
function ultrapassados(participantes: Participante[], copos: Copo[], copoMl: number, autor: string, copoId: string) {
  const antes = ordemRanking(participantes, copos.filter((c) => c.id !== copoId), copoMl).map((r) => r.id);
  const depois = ordemRanking(participantes, copos, copoMl).map((r) => r.id);
  const posAntes = antes.indexOf(autor);
  const frente = new Set(posAntes === -1 ? antes : antes.slice(0, posAntes));
  const posDepois = depois.indexOf(autor);
  return depois
    .map((id, indice) => ({ id, posicao: indice + 1 }))
    .filter(({ id }, indice) => indice > posDepois && frente.has(id));
}

/**
 * Avisos depois de um registro ou de uma mudança no feed:
 * - evento do feed (recado, comentário, selfie) para todos, menos o autor;
 * - "te ultrapassou no ranking" só para quem o autor do copo passou;
 * - "temos um novo número 1" para todos quando a liderança muda.
 * Cada inscrição recebe no máximo um aviso de ranking (o pessoal tem prioridade).
 */
export function agendarNotificacao(evento?: EventoPush, verificarLider = false, copo?: { id: string; participanteId: string }) {
  const vapid = configuracaoPush();
  if (!vapid) return;
  after(async () => {
    const [inscricoes, mudouLider] = await Promise.all([
      db.listarInscricoesPush(),
      verificarLider ? db.registrarLiderPush() : false,
    ]);
    if (inscricoes.length === 0) return;
    const [dados, ajustes] = copo || mudouLider ? await Promise.all([db.tudo(), db.ajustes()]) : [null, null];

    const aviso: Aviso | null = evento ? {
      titulo: tituloEvento[evento.tipo],
      mensagem: "Abra o CHOPP BI para acompanhar a festa.",
      destino: "/feed",
      tag: `${evento.tipo}-${evento.id}`,
    } : null;

    const nomes = new Map(dados?.participantes.map((p) => [p.id, p.nome]));
    const lider = mudouLider && dados && ajustes ? ordemRanking(dados.participantes, dados.copos, ajustes.copoMl)[0] : undefined;
    const passados = copo && dados && ajustes
      ? new Map(ultrapassados(dados.participantes, dados.copos, ajustes.copoMl, copo.participanteId, copo.id).map((u) => [u.id, u.posicao]))
      : new Map<string, number>();
    const autorCopo = copo ? primeiroNome(nomes.get(copo.participanteId) ?? "Alguém") : "";

    function avisoRanking(participanteId: string): Aviso | null {
      const posicao = passados.get(participanteId);
      if (copo && posicao !== undefined) {
        return {
          titulo: `${autorCopo} te ultrapassou no ranking`,
          mensagem: `Você caiu para o ${posicao}º lugar.`,
          destino: "/dashboard",
          tag: `ultrapassagem-${copo.id}`,
        };
      }
      if (!mudouLider) return null;
      if (lider && participanteId === lider.id) {
        return { titulo: "Você é o novo número 1", mensagem: "Você assumiu a liderança do ranking.", destino: "/dashboard", tag: "lideranca-geral" };
      }
      return {
        titulo: "Temos um novo número 1",
        mensagem: lider ? `${lider.nome} assumiu a liderança do ranking.` : "Veja o ranking geral da festa no painel.",
        destino: "/dashboard",
        tag: "lideranca-geral",
      };
    }

    for (let indice = 0; indice < inscricoes.length; indice += 25) {
      const lote = inscricoes.slice(indice, indice + 25);
      await Promise.allSettled(lote.flatMap((inscricao) => {
        const ranking = avisoRanking(inscricao.participanteId);
        return [
          ...(aviso && inscricao.participanteId !== evento?.autor ? [entregar(inscricao, aviso, vapid)] : []),
          ...(ranking ? [entregar(inscricao, ranking, vapid)] : []),
        ];
      }));
    }
  });
}

function formatarTempo(ms: number) {
  const minutos = Math.max(1, Math.round(ms / 60000));
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

// Próxima hora cheia da contagem que esta instância ainda não tentou avisar.
// Evita uma escrita no banco a cada atualização do painel.
let proximoLembrete = 0;

/**
 * Lembrete de hora em hora, contado a partir do início da contagem: quanto tempo
 * falta e quantos litros restam no barril. Chamado nas leituras do painel (que os
 * celulares fazem a cada poucos segundos); o banco garante um envio por hora.
 */
export function agendarLembrete(ajustes: Ajustes, copos: Copo[], agora = Date.now()) {
  if (agora < proximoLembrete || ajustes.encerradaEm) return;
  const inicio = Date.parse(ajustes.inicioContagem);
  const fim = Date.parse(ajustes.fimContagem);
  if (!Number.isFinite(inicio) || !Number.isFinite(fim) || agora < inicio + HORA_MS || agora >= fim - 5 * 60000) return;
  const slot = inicio + Math.floor((agora - inicio) / HORA_MS) * HORA_MS;
  proximoLembrete = slot + HORA_MS;
  const vapid = configuracaoPush();
  if (!vapid) return;

  const estoque = ajustes.estoqueLitros + (ajustes.reservaLiberada ? RESERVA_LITROS : 0);
  const consumidos = copos.reduce((total, c) => total + (c.volumeMl ?? ajustes.copoMl), 0) / 1000;
  const restantes = Math.max(0, estoque - consumidos);
  const aviso: Aviso = {
    titulo: `Faltam ${formatarTempo(fim - agora)} para o fim`,
    mensagem: restantes > 0
      ? `Ainda restam ${restantes.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L no barril.`
      : "O barril já secou.",
    destino: "/inicio",
    tag: `lembrete-${slot}`,
  };

  after(async () => {
    if (!await db.reivindicarLembretePush(slot)) return;
    const inscricoes = await db.listarInscricoesPush();
    for (let indice = 0; indice < inscricoes.length; indice += 25) {
      await Promise.allSettled(inscricoes.slice(indice, indice + 25).map((inscricao) => entregar(inscricao, aviso, vapid)));
    }
  });
}
