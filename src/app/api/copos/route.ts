import { comAcessoEvento, festaEncerrada } from "@/lib/api";
import { createHash, randomUUID } from "node:crypto";
import { COOLDOWN_SEGUNDOS, estimarVolume, NIVEIS_COPO, type NivelCopo } from "@/lib/config";
import { db } from "@/lib/db";
import { apagarFotos, salvarFoto } from "@/lib/fotos";
import { agendarNotificacao } from "@/lib/notificacoes";
import { calcularDashboard } from "@/lib/stats";
import type { Copo } from "@/lib/types";

const MAX_BYTES = 3 * 1024 * 1024;

function aguardar(ultimo: Copo | null) {
  const espera = ultimo ? COOLDOWN_SEGUNDOS - (Date.now() - Date.parse(ultimo.criadoEm)) / 1000 : 0;
  if (espera <= 0) return null;
  const segundos = Math.ceil(espera);
  return Response.json(
    { erro: `Espere ${segundos} s para registrar outro copo.` },
    { status: 429, headers: { "Retry-After": String(segundos) } },
  );
}

async function confirmar(copo: Copo) {
  const [{ participantes, copos }, ajustes] = await Promise.all([db.tudo(), db.ajustes()]);
  const painel = calcularDashboard(participantes, copos, ajustes);
  const idx = painel.ranking.findIndex((r) => r.id === copo.participanteId);
  return Response.json({
    copo: { ...copo, foto: copo.fotoOculta ? null : copo.foto },
    total: painel.ranking[idx]?.copos ?? 0,
    posicao: idx >= 0 ? idx + 1 : null,
  });
}

async function descartarFoto(chave: string) {
  await apagarFotos([chave]).catch((erro) => console.error("[copos] falha ao descartar selfie:", erro));
}

async function _POST(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Cadastre-se primeiro." }, { status: 401 });

  const envio = req.headers.get("x-envio-id");
  if (envio !== null && !/^[0-9a-f]{32}$/.test(envio))
    return Response.json({ erro: "Identificador de envio inválido." }, { status: 400 });
  const id = envio ? createHash("sha256").update(`${eu.id}:${envio}`).digest("hex") : randomUUID();
  const existente = envio ? await db.copoPorId(id) : null;
  if (existente) return confirmar(existente);
  const { copoMl, encerradaEm } = await db.ajustes();
  if (encerradaEm) return festaEncerrada();

  const espera = aguardar(await db.ultimoCopo(eu.id));
  if (espera) {
    const repetido = envio ? await db.copoPorId(id) : null;
    return repetido ? confirmar(repetido) : espera;
  }

  const form = await req.formData().catch(() => null);
  const foto = form?.get("foto");
  if (!(foto instanceof Blob) || foto.size === 0)
    return Response.json({ erro: "Cadê a selfie? Tire uma foto para registrar o copo." }, { status: 400 });
  if (foto.size > MAX_BYTES) return Response.json({ erro: "Foto grande demais." }, { status: 413 });
  if (foto.type && !foto.type.startsWith("image/"))
    return Response.json({ erro: "O arquivo precisa ser uma imagem." }, { status: 400 });

  const nivel = form?.get("nivel") ?? "normal";
  if (typeof nivel !== "string" || !Object.hasOwn(NIVEIS_COPO, nivel))
    return Response.json({ erro: "Selecione o nível do copo." }, { status: 400 });
  const volumeMl = estimarVolume(copoMl, nivel as NivelCopo);
  const legendaBruta = form?.get("legenda");
  let legenda: string | null = null;
  if (typeof legendaBruta === "string") {
    const limpa = legendaBruta.trim();
    if (limpa.length > 140) {
      return Response.json({ erro: "A legenda pode ter no máximo 140 caracteres." }, { status: 400 });
    }
    if (limpa.length > 0) legenda = limpa;
  }

  const chave = await salvarFoto(foto);
  let copo: Copo | null;
  try {
    copo = await db.registrarCopo({ id, participanteId: eu.id, foto: chave, legenda, volumeMl });
  } catch (erro) {
    // Uma falha de conexão com o banco também pode acontecer após a confirmação.
    const leitura = await db.copoPorId(id).then((registro) => ({ registro })).catch(() => null);
    if (!leitura) throw erro;
    if (leitura.registro?.foto !== chave) await descartarFoto(chave);
    if (leitura.registro) {
      if (leitura.registro.foto === chave) agendarNotificacao({ tipo: "selfie", id, autor: eu.id }, true, { id, participanteId: eu.id });
      return confirmar(leitura.registro);
    }
    throw erro;
  }
  if (copo?.foto !== chave) await descartarFoto(chave);
  if (copo) {
    if (copo.foto === chave) agendarNotificacao({ tipo: "selfie", id, autor: eu.id }, true, { id, participanteId: eu.id });
    return confirmar(copo);
  }
  if ((await db.ajustes()).encerradaEm) return festaEncerrada();
  return aguardar(await db.ultimoCopo(eu.id)) ??
    Response.json({ erro: "O registro não foi concluído. Tente novamente." }, { status: 409 });
}

export const POST = comAcessoEvento(_POST);
