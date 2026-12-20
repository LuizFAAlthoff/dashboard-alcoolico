import { INTERVALO_SERIE_MIN, JANELA_RITMO_MIN, MIN_REGISTROS_PREVISAO, RESERVA_LITROS } from "./config";
import { contagensVazias } from "./reacoes";
import type { Ajustes, AlvoReacao, Copo, MensagemFeed, Participante, Reacao, TipoPublicacao, TipoReacao } from "./types";

const fotoUrl = (chave: string | null) => (chave ? `/api/fotos/${chave}` : null);
export const selfiePublica = (copo: Copo) => fotoUrl(copo.fotoOculta ? null : copo.foto);
export function fotoPerfilPublica(perfil: Participante | undefined, copo?: Copo) {
  if (perfil?.fotoPerfil) return fotoUrl(perfil.fotoPerfil);
  return copo && copo.participanteId === perfil?.id && copo.id === perfil.fotoPerfilCopoId ? selfiePublica(copo) : null;
}
const MIN = 60_000;

export const chaveArea = (area: string) =>
  area
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

export const chaveNome = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

function agruparCopos(copos: Copo[]) {
  const porPessoa = new Map<string, Copo[]>();
  for (const c of copos) {
    const lista = porPessoa.get(c.participanteId) ?? [];
    lista.push(c);
    porPessoa.set(c.participanteId, lista);
  }
  return porPessoa;
}

function montarRankingIndividual(participantes: Participante[], porPessoa: Map<string, Copo[]>, copoMl: number, agora: number, inicioJanela: number) {
  return participantes
    .map((p) => {
      const meus = porPessoa.get(p.id) ?? [];
      const ultimo = meus.at(-1);
      const comFoto = meus.findLast((c) => c.foto && !c.fotoOculta);
      const selfie = comFoto ? selfiePublica(comFoto) : null;
      return {
        id: p.id,
        nome: p.nome,
        area: p.area,
        copos: meus.length,
        litros: meus.reduce((total, copo) => total + (copo.volumeMl ?? copoMl), 0) / 1000,
        ultimoCopo: ultimo?.criadoEm ?? null,
        foto: fotoPerfilPublica(p, p.fotoPerfilCopoId ? meus.find((copo) => copo.id === p.fotoPerfilCopoId) : undefined) ?? selfie,
        selfie,
        naJanela: meus.filter((c) => Date.parse(c.criadoEm) >= inicioJanela && Date.parse(c.criadoEm) <= agora).length,
      };
    })
    .sort(
      (a, b) =>
        b.copos - a.copos ||
        b.litros - a.litros ||
        (a.ultimoCopo ?? "").localeCompare(b.ultimoCopo ?? "") ||
        a.nome.localeCompare(b.nome),
    );
}

export function calcularRankingIndividual(participantes: Participante[], copos: Copo[], copoMl: number, agora = Date.now()) {
  return montarRankingIndividual(participantes, agruparCopos(copos), copoMl, agora, agora - JANELA_RITMO_MIN * MIN);
}

export type Dashboard = ReturnType<typeof calcularDashboard>;

export function calcularDashboard(
  participantes: Participante[],
  copos: Copo[],
  ajustes: Ajustes,
  agora = Date.now(),
) {
  const volumeMl = (c: Copo) => c.volumeMl ?? ajustes.copoMl;
  const somarVolume = (lista: Copo[]) => lista.reduce((total, c) => total + volumeMl(c), 0);
  const porPessoa = agruparCopos(copos);
  const pessoa = new Map(participantes.map((p) => [p.id, p]));
  const ts = (c: Copo) => new Date(c.criadoEm).getTime();

  // ---- KPIs
  const inicioJanela = agora - JANELA_RITMO_MIN * MIN;
  const coposJanela = copos.filter((c) => ts(c) >= inicioJanela && ts(c) <= agora);
  const ritmoHora = (coposJanela.length * 60) / JANELA_RITMO_MIN;
  const ativos = new Set(coposJanela.map((c) => c.participanteId)).size;
  const litros = somarVolume(copos) / 1000;
  const estoqueLitros = ajustes.estoqueLitros + (ajustes.reservaLiberada ? RESERVA_LITROS : 0);
  const estoqueRestanteL = Math.max(0, estoqueLitros - litros);
  const litrosPorHora = (somarVolume(coposJanela) / 1000) * (60 / JANELA_RITMO_MIN);
  const fimPrevisto =
    estoqueRestanteL > 0 && litrosPorHora > 0 && coposJanela.length >= MIN_REGISTROS_PREVISAO
      ? new Date(agora + (estoqueRestanteL / litrosPorHora) * 60 * MIN).toISOString()
      : null;
  const bebedores = porPessoa.size;

  const ranking = montarRankingIndividual(participantes, porPessoa, ajustes.copoMl, agora, inicioJanela);

  // ---- Por área (agrupa grafias diferentes: "TI", "ti", "T.I.")
  const grupos = new Map<string, { nomes: Map<string, number>; pessoas: number; copos: number; volumeMl: number }>();
  for (const p of participantes) {
    const k = chaveArea(p.area) || "semarea";
    const g = grupos.get(k) ?? { nomes: new Map(), pessoas: 0, copos: 0, volumeMl: 0 };
    g.nomes.set(p.area, (g.nomes.get(p.area) ?? 0) + 1);
    g.pessoas += 1;
    const meus = porPessoa.get(p.id) ?? [];
    g.copos += meus.length;
    g.volumeMl += somarVolume(meus);
    grupos.set(k, g);
  }
  const areas = [...grupos.values()]
    .map((g) => ({
      area: [...g.nomes.entries()].sort((a, b) => b[1] - a[1])[0][0],
      pessoas: g.pessoas,
      copos: g.copos,
      litros: g.volumeMl / 1000,
      mediaPorPessoa: g.copos / g.pessoas,
    }))
    .sort((a, b) => b.copos - a.copos || b.mediaPorPessoa - a.mediaPorPessoa);

  // ---- Série temporal em baldes de 15 min
  const BALDE = INTERVALO_SERIE_MIN * MIN;
  const serie: { t: string; copos: number; acumulado: number; litros: number }[] = [];
  if (copos.length) {
    const inicio = Math.floor(ts(copos[0]) / BALDE) * BALDE;
    const fim = Math.max(agora, ts(copos[copos.length - 1]));
    let acumulado = 0;
    let volumeAcumulado = 0;
    let i = 0;
    for (let t = inicio; t <= fim; t += BALDE) {
      let n = 0;
      while (i < copos.length && ts(copos[i]) < t + BALDE) {
        n++;
        volumeAcumulado += volumeMl(copos[i]);
        i++;
      }
      acumulado += n;
      serie.push({ t: new Date(t).toISOString(), copos: n, acumulado, litros: volumeAcumulado / 1000 });
    }
  }

  // ---- Feed dos últimos copos
  const ordem = new Map<string, number>();
  for (const lista of porPessoa.values()) lista.forEach((c, i) => ordem.set(c.id, i + 1));
  const feed = copos
    .slice(-12)
    .reverse()
    .map((c) => ({
      id: c.id,
      nome: pessoa.get(c.participanteId)?.nome ?? "?",
      area: pessoa.get(c.participanteId)?.area ?? "",
      foto: selfiePublica(c),
      criadoEm: c.criadoEm,
      n: ordem.get(c.id) ?? 0,
    }));

  // ---- Destaques
  const lider = ranking[0]?.copos ? ranking[0] : null;
  const areaMaisSedenta = [...areas].filter((a) => a.copos > 0).sort((a, b) => b.mediaPorPessoa - a.mediaPorPessoa)[0] ?? null;
  const embalado = [...ranking].filter((r) => r.naJanela > 0).sort((a, b) => b.naJanela - a.naJanela)[0] ?? null;

  return {
    agora: new Date(agora).toISOString(),
    ajustes,
    kpis: {
      copos: copos.length,
      litros,
      participantes: participantes.length,
      bebedores,
      ativos,
      ritmoHora,
      registrosNaJanela: coposJanela.length,
      mediaPorPessoa: bebedores ? copos.length / bebedores : 0,
      estoqueLitros,
      estoqueRestanteL,
      fimPrevisto,
      primeiroCopo: copos[0]?.criadoEm ?? null,
    },
    ranking,
    areas,
    serie,
    feed,
    destaques: { lider, areaMaisSedenta, embalado },
  };
}

export type LinhaDoTempo = ReturnType<typeof calcularLinhaDoTempo>;

export function calcularLinhaDoTempo(participantes: Participante[], copos: Copo[]) {
  return participantes
    .map((p) => {
      const meus = copos.filter((c) => c.participanteId === p.id);
      return {
        id: p.id,
        nome: p.nome,
        area: p.area,
        total: meus.length,
        fotos: meus
          .map((c, i) => ({ id: c.id, n: i + 1, criadoEm: c.criadoEm, foto: selfiePublica(c) }))
          .filter((f): f is typeof f & { foto: string } => !!f.foto),
      };
    })
    .filter((p) => p.fotos.length > 0)
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

export type ResumoReacoes = {
  contagens: Record<TipoReacao, number>;
  minhasReacoes: TipoReacao[];
};

export function resumirReacoes(reacoes: Reacao[], meuId: string | null = null): ResumoReacoes {
  const contagens = contagensVazias();
  const minhas = new Set<TipoReacao>();
  for (const r of reacoes) {
    if (r.emoji in contagens) {
      contagens[r.emoji] += 1;
      if (meuId && r.participanteId === meuId) minhas.add(r.emoji);
    }
  }
  return { contagens, minhasReacoes: [...minhas] };
}

export type ComentarioFeed = {
  id: string;
  participanteId: string;
  nome: string;
  area: string;
  avatar: string | null;
  texto: string;
  criadoEm: string;
};

export type ItemFeed =
  | {
      tipo: "copo";
      id: string;
      participanteId: string;
      nome: string;
      area: string;
      avatar: string | null;
      temSelfies?: boolean;
      n: number;
      foto: string | null;
      legenda: string | null;
      criadoEm: string;
      contagens: Record<TipoReacao, number>;
      minhasReacoes: TipoReacao[];
      comentarios: ComentarioFeed[];
    }
  | {
      tipo: "mensagem";
      id: string;
      participanteId: string;
      nome: string;
      area: string;
      avatar: string | null;
      temSelfies?: boolean;
      texto: string;
      foto?: string | null;
      tipoPublicacao?: TipoPublicacao | null;
      criadoEm: string;
      contagens: Record<TipoReacao, number>;
      minhasReacoes: TipoReacao[];
    };

export type FeedDados = ReturnType<typeof calcularFeed> & { encerradaEm?: string };

export function calcularFeed(
  participantes: Participante[],
  copos: Copo[],
  mensagens: MensagemFeed[],
  reacoes: Reacao[],
  meuId: string | null = null,
  agora = Date.now(),
) {
  const pessoa = new Map(participantes.map((p) => [p.id, p]));
  const porPessoa = new Map<string, Copo[]>();
  const avatarPorPessoa = new Map<string, string | null>();
  const copoPorId = new Map<string, Copo>();
  const avatarDe = (id: string) => {
    const perfil = pessoa.get(id);
    const copo = perfil?.fotoPerfilCopoId ? copoPorId.get(perfil.fotoPerfilCopoId) : undefined;
    return fotoPerfilPublica(perfil, copo) ?? avatarPorPessoa.get(id) ?? null;
  };
  const ordem = new Map<string, number>();

  for (const c of copos) {
    copoPorId.set(c.id, c);
    const lista = porPessoa.get(c.participanteId) ?? [];
    lista.push(c);
    porPessoa.set(c.participanteId, lista);
    ordem.set(c.id, lista.length);
    const selfie = selfiePublica(c);
    if (selfie) avatarPorPessoa.set(c.participanteId, selfie);
  }

  const reacoesPorAlvo = new Map<string, Reacao[]>();
  for (const r of reacoes) {
    const chave = `${r.alvoTipo}:${r.alvoId}`;
    const lista = reacoesPorAlvo.get(chave) ?? [];
    lista.push(r);
    reacoesPorAlvo.set(chave, lista);
  }
  const resumo = (alvoTipo: AlvoReacao, alvoId: string) =>
    resumirReacoes(reacoesPorAlvo.get(`${alvoTipo}:${alvoId}`) ?? [], meuId);

  const comentariosPorCopo = new Map<string, ComentarioFeed[]>();
  const mensagensLivres: MensagemFeed[] = [];
  for (const m of mensagens) {
    if (m.copoId) {
      const autor = pessoa.get(m.participanteId);
      const lista = comentariosPorCopo.get(m.copoId) ?? [];
      lista.push({
        id: m.id,
        participanteId: m.participanteId,
        nome: autor?.nome ?? "?",
        area: autor?.area ?? "",
        avatar: avatarDe(m.participanteId),
        texto: m.texto,
        criadoEm: m.criadoEm,
      });
      comentariosPorCopo.set(m.copoId, lista);
    } else {
      mensagensLivres.push(m);
    }
  }

  const itensCopos: ItemFeed[] = copos.map((c) => {
    const autor = pessoa.get(c.participanteId);
    const { contagens, minhasReacoes } = resumo("copo", c.id);
    return {
      tipo: "copo",
      id: c.id,
      participanteId: c.participanteId,
      nome: autor?.nome ?? "?",
      area: autor?.area ?? "",
      avatar: avatarDe(c.participanteId),
      temSelfies: avatarPorPessoa.has(c.participanteId),
      n: ordem.get(c.id) ?? 1,
      foto: selfiePublica(c),
      legenda: c.legenda ?? null,
      criadoEm: c.criadoEm,
      contagens,
      minhasReacoes,
      comentarios: comentariosPorCopo.get(c.id) ?? [],
    };
  });

  const itensMensagens: ItemFeed[] = mensagensLivres.map((m) => {
    const autor = pessoa.get(m.participanteId);
    const { contagens, minhasReacoes } = resumo("mensagem", m.id);
    return {
      tipo: "mensagem",
      id: m.id,
      participanteId: m.participanteId,
      nome: autor?.nome ?? "?",
      area: autor?.area ?? "",
      avatar: avatarDe(m.participanteId),
      temSelfies: avatarPorPessoa.has(m.participanteId),
      texto: m.texto,
      foto: fotoUrl(m.foto ?? null),
      tipoPublicacao: m.tipoPublicacao ?? null,
      criadoEm: m.criadoEm,
      contagens,
      minhasReacoes,
    };
  });

  const itens = [...itensCopos, ...itensMensagens]
    .sort((a, b) => Date.parse(b.criadoEm) - Date.parse(a.criadoEm));
  let fotoDestaque: ItemFeed | null = null;
  // A ordem cronológica prioriza a foto mais recente em caso de empate.
  for (const item of itens) {
    if (item.foto && item.contagens["foto-capa"] > (fotoDestaque?.contagens["foto-capa"] ?? 0)) {
      fotoDestaque = item;
    }
  }

  return {
    agora: new Date(agora).toISOString(),
    totalFotos: copos.filter((c) => c.foto && !c.fotoOculta).length + mensagensLivres.filter((m) => m.foto).length,
    totalMensagens: mensagensLivres.filter((m) => !m.tipoPublicacao).length,
    itens: itens.slice(0, 60),
    fotoDestaque,
  };
}
