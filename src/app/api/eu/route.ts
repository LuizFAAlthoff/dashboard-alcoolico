import { perfilEhAdmin } from "@/lib/acesso-admin";
import { comAcessoEvento, limparTexto } from "@/lib/api";
import { db } from "@/lib/db";
import { apagarFotos, fotoUrl, salvarFoto } from "@/lib/fotos";
import { calcularDashboard, chaveArea, selfiePublica } from "@/lib/stats";
import type { Participante } from "@/lib/types";

async function responderPerfil(eu: Participante) {
  const [{ participantes, copos }, ajustes] = await Promise.all([db.tudo(), db.ajustes()]);
  const painel = calcularDashboard(participantes, copos, ajustes);
  const idx = painel.ranking.findIndex((r) => r.id === eu.id);
  const minhaLinha = idx >= 0 ? painel.ranking[idx] : null;
  const posicao = minhaLinha && minhaLinha.copos > 0 ? idx + 1 : null;

  const areasComCopos = painel.areas.filter((a) => a.copos > 0);
  const minhaAreaChave = chaveArea(eu.area);
  const idxArea = areasComCopos.findIndex((a) => chaveArea(a.area) === minhaAreaChave);
  const posicaoArea = idxArea >= 0 ? idxArea + 1 : null;

  const meus = copos.filter((c) => c.participanteId === eu.id);
  return Response.json(
    {
      participante: { ...eu, fotoPerfil: fotoUrl(eu.fotoPerfil ?? null) },
      administrador: perfilEhAdmin(eu.id),
      copos: meus.length,
      copoMl: ajustes.copoMl,
      litros: minhaLinha?.litros ?? 0,
      posicao,
      posicaoArea,
      totalAreas: areasComCopos.length,
      ultimoCopo: meus.at(-1)?.criadoEm ?? null,
      fotos: meus.map(selfiePublica).filter((foto): foto is string => foto !== null).slice(-6),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

async function _GET(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Participante não encontrado." }, { status: 404 });
  const parametros = new URL(req.url).searchParams;
  if (parametros.get("somenteId") === "1") {
    return Response.json({ id: eu.id }, { headers: { "Cache-Control": "no-store" } });
  }
  return responderPerfil(eu);
}

async function descartarFoto(chave: string) {
  await apagarFotos([chave]).catch((erro) => console.error("[perfil] falha ao remover foto:", erro));
}

async function _PATCH(req: Request) {
  const token = req.headers.get("x-token") ?? "";
  const eu = token ? await db.participantePorToken(token) : null;
  if (!eu) return Response.json({ erro: "Entre na festa para editar seu perfil." }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const nome = limparTexto(form?.get("nome"), 40);
  const area = limparTexto(form?.get("area"), 40);
  if (nome.length < 2) return Response.json({ erro: "Informe seu nome." }, { status: 400 });
  if (area.length < 2) return Response.json({ erro: "Informe sua equipe ou área." }, { status: 400 });

  const arquivo = form?.get("foto");
  let fotoPerfil: string | null | undefined = form?.get("removerFoto") === "1" ? null : undefined;
  if (arquivo != null) {
    if (!(arquivo instanceof Blob) || arquivo.type !== "image/jpeg" || arquivo.size < 4) {
      return Response.json({ erro: "Escolha uma foto válida." }, { status: 400 });
    }
    if (arquivo.size > 3 * 1024 * 1024) return Response.json({ erro: "A foto é grande demais." }, { status: 413 });
    const assinatura = new Uint8Array(await arquivo.slice(0, 3).arrayBuffer());
    if (assinatura[0] !== 0xff || assinatura[1] !== 0xd8 || assinatura[2] !== 0xff) {
      return Response.json({ erro: "Escolha uma foto válida." }, { status: 400 });
    }
    fotoPerfil = await salvarFoto(arquivo);
  }

  let resultado: Awaited<ReturnType<typeof db.atualizarPerfil>>;
  try {
    resultado = await db.atualizarPerfil(eu.id, { nome, area, fotoPerfil });
  } catch (erro) {
    if (fotoPerfil) {
      // Se a confirmação da gravação se perdeu, confira a referência antes de remover o arquivo.
      const leitura = await db.participantePorToken(token).then((perfil) => ({ perfil })).catch(() => null);
      if (leitura && leitura.perfil?.fotoPerfil !== fotoPerfil) await descartarFoto(fotoPerfil);
    }
    throw erro;
  }
  if (typeof resultado === "string") {
    if (fotoPerfil) await descartarFoto(fotoPerfil);
    return resultado === "conflito"
      ? Response.json({ erro: "Já existe um perfil com esse nome e equipe." }, { status: 409 })
      : Response.json({ erro: "Entre na festa para editar seu perfil." }, { status: 401 });
  }
  if (resultado.fotoAnterior && resultado.fotoAnterior !== resultado.participante.fotoPerfil) {
    await descartarFoto(resultado.fotoAnterior);
  }
  return responderPerfil(resultado.participante);
}

export const GET = comAcessoEvento(_GET);
export const PATCH = comAcessoEvento(_PATCH);
