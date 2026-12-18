import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { DEFAULTS } from "./config";
import { chaveArea, chaveNome } from "./stats";
import type {
  Ajustes,
  AlvoReacao,
  Copo,
  MensagemFeed,
  Participante,
  ParticipanteComToken,
  Reacao,
  TipoReacao,
} from "./types";

/**
 * Camada de dados. Usa Postgres (Neon) quando DATABASE_URL/POSTGRES_URL existe;
 * caso contrário grava num arquivo JSON local em .data/ (bom para desenvolvimento).
 */
interface Banco {
  criarParticipante(nome: string, area: string): Promise<ParticipanteComToken>;
  participantePorToken(token: string): Promise<Participante | null>;
  participantePorNomeArea(nome: string, area: string): Promise<ParticipanteComToken | null>;
  ultimoCopo(participanteId: string): Promise<Copo | null>;
  registrarCopo(participanteId: string, foto: string | null, legenda?: string | null): Promise<Copo>;
  tudo(): Promise<{ participantes: Participante[]; copos: Copo[] }>;
  listarFeed(): Promise<{
    participantes: Participante[];
    copos: Copo[];
    mensagens: MensagemFeed[];
    reacoes: Reacao[];
  }>;
  criarMensagem(participanteId: string, texto: string, copoId?: string | null): Promise<MensagemFeed>;
  ultimaMensagem(participanteId: string): Promise<MensagemFeed | null>;
  alternarReacao(
    alvoTipo: AlvoReacao,
    alvoId: string,
    participanteId: string,
    emoji: TipoReacao,
  ): Promise<{ ativo: boolean }>;
  reacoesDoAlvo(alvoTipo: AlvoReacao, alvoId: string): Promise<Reacao[]>;
  existeAlvo(alvoTipo: AlvoReacao, alvoId: string): Promise<boolean>;
  apagarCopo(id: string): Promise<Copo | null>;
  apagarTudo(): Promise<string[]>; // devolve as chaves das fotos apagadas
  ajustes(): Promise<Ajustes>;
  salvarAjustes(a: Partial<Ajustes>): Promise<Ajustes>;
}

const novoToken = () => randomBytes(24).toString("base64url");

// ---------------------------------------------------------------- Postgres

function bancoPostgres(url: string): Banco {
  const sql = neon(url);
  let pronto: Promise<unknown> | null = null;

  const migrar = () =>
    (pronto ??= (async () => {
      await sql`CREATE TABLE IF NOT EXISTS participantes (
        id TEXT PRIMARY KEY,
        token TEXT UNIQUE NOT NULL,
        nome TEXT NOT NULL,
        area TEXT NOT NULL,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS copos (
        id TEXT PRIMARY KEY,
        participante_id TEXT NOT NULL REFERENCES participantes(id) ON DELETE CASCADE,
        foto TEXT,
        legenda TEXT,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`ALTER TABLE copos ADD COLUMN IF NOT EXISTS legenda TEXT`;
      await sql`CREATE INDEX IF NOT EXISTS copos_participante ON copos(participante_id, criado_em)`;
      await sql`CREATE TABLE IF NOT EXISTS mensagens_feed (
        id TEXT PRIMARY KEY,
        participante_id TEXT NOT NULL REFERENCES participantes(id) ON DELETE CASCADE,
        copo_id TEXT REFERENCES copos(id) ON DELETE CASCADE,
        texto TEXT NOT NULL,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS mensagens_feed_criado ON mensagens_feed(criado_em)`;
      await sql`CREATE TABLE IF NOT EXISTS reacoes (
        id TEXT PRIMARY KEY,
        alvo_tipo TEXT NOT NULL,
        alvo_id TEXT NOT NULL,
        participante_id TEXT NOT NULL REFERENCES participantes(id) ON DELETE CASCADE,
        emoji TEXT NOT NULL,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE(alvo_tipo, alvo_id, participante_id, emoji)
      )`;
      await sql`CREATE INDEX IF NOT EXISTS reacoes_alvo ON reacoes(alvo_tipo, alvo_id)`;
      await sql`CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)`;
    })().catch((e) => {
      pronto = null;
      throw e;
    }));

  type LinhaP = { id: string; nome: string; area: string; criado_em: string | Date };
  type LinhaC = {
    id: string;
    participante_id: string;
    foto: string | null;
    legenda?: string | null;
    criado_em: string | Date;
  };
  type LinhaM = {
    id: string;
    participante_id: string;
    copo_id: string | null;
    texto: string;
    criado_em: string | Date;
  };
  type LinhaR = {
    id: string;
    alvo_tipo: AlvoReacao;
    alvo_id: string;
    participante_id: string;
    emoji: TipoReacao;
    criado_em: string | Date;
  };
  const iso = (d: string | Date) => new Date(d).toISOString();
  const toP = (r: LinhaP): Participante => ({ id: r.id, nome: r.nome, area: r.area, criadoEm: iso(r.criado_em) });
  const toC = (r: LinhaC): Copo => ({
    id: r.id,
    participanteId: r.participante_id,
    foto: r.foto,
    legenda: r.legenda ?? null,
    criadoEm: iso(r.criado_em),
  });
  const toM = (r: LinhaM): MensagemFeed => ({
    id: r.id,
    participanteId: r.participante_id,
    copoId: r.copo_id ?? null,
    texto: r.texto,
    criadoEm: iso(r.criado_em),
  });
  const toR = (r: LinhaR): Reacao => ({
    id: r.id,
    alvoTipo: r.alvo_tipo,
    alvoId: r.alvo_id,
    participanteId: r.participante_id,
    emoji: r.emoji,
    criadoEm: iso(r.criado_em),
  });

  return {
    async criarParticipante(nome, area) {
      await migrar();
      const id = randomUUID();
      const token = novoToken();
      const rows = (await sql`INSERT INTO participantes (id, token, nome, area)
        VALUES (${id}, ${token}, ${nome}, ${area}) RETURNING id, nome, area, criado_em`) as LinhaP[];
      return { ...toP(rows[0]), token };
    },
    async participantePorToken(token) {
      await migrar();
      const rows = (await sql`SELECT id, nome, area, criado_em FROM participantes WHERE token = ${token}`) as LinhaP[];
      return rows[0] ? toP(rows[0]) : null;
    },
    async participantePorNomeArea(nome, area) {
      await migrar();
      const alvoNome = chaveNome(nome);
      const alvoArea = chaveArea(area);
      const rows = (await sql`SELECT id, token, nome, area, criado_em FROM participantes ORDER BY criado_em`) as (LinhaP & { token: string })[];
      const match = rows.find((r) => chaveNome(r.nome) === alvoNome && chaveArea(r.area) === alvoArea);
      return match ? { ...toP(match), token: match.token } : null;
    },
    async ultimoCopo(participanteId) {
      await migrar();
      const rows = (await sql`SELECT * FROM copos WHERE participante_id = ${participanteId}
        ORDER BY criado_em DESC LIMIT 1`) as LinhaC[];
      return rows[0] ? toC(rows[0]) : null;
    },
    async registrarCopo(participanteId, foto, legenda = null) {
      await migrar();
      const rows = (await sql`INSERT INTO copos (id, participante_id, foto, legenda)
        VALUES (${randomUUID()}, ${participanteId}, ${foto}, ${legenda}) RETURNING *`) as LinhaC[];
      return toC(rows[0]);
    },
    async tudo() {
      await migrar();
      const [p, c] = await Promise.all([
        sql`SELECT id, nome, area, criado_em FROM participantes ORDER BY criado_em`,
        sql`SELECT * FROM copos ORDER BY criado_em`,
      ]);
      return { participantes: (p as LinhaP[]).map(toP), copos: (c as LinhaC[]).map(toC) };
    },
    async listarFeed() {
      await migrar();
      const [p, c, m, r] = await Promise.all([
        sql`SELECT id, nome, area, criado_em FROM participantes ORDER BY criado_em`,
        sql`SELECT * FROM copos ORDER BY criado_em`,
        sql`SELECT * FROM mensagens_feed ORDER BY criado_em`,
        sql`SELECT * FROM reacoes ORDER BY criado_em`,
      ]);
      return {
        participantes: (p as LinhaP[]).map(toP),
        copos: (c as LinhaC[]).map(toC),
        mensagens: (m as LinhaM[]).map(toM),
        reacoes: (r as LinhaR[]).map(toR),
      };
    },
    async criarMensagem(participanteId, texto, copoId = null) {
      await migrar();
      const rows = (await sql`INSERT INTO mensagens_feed (id, participante_id, copo_id, texto)
        VALUES (${randomUUID()}, ${participanteId}, ${copoId}, ${texto}) RETURNING *`) as LinhaM[];
      return toM(rows[0]);
    },
    async ultimaMensagem(participanteId) {
      await migrar();
      const rows = (await sql`SELECT * FROM mensagens_feed WHERE participante_id = ${participanteId}
        ORDER BY criado_em DESC LIMIT 1`) as LinhaM[];
      return rows[0] ? toM(rows[0]) : null;
    },
    async alternarReacao(alvoTipo, alvoId, participanteId, emoji) {
      await migrar();
      const removidas = (await sql`DELETE FROM reacoes
        WHERE alvo_tipo = ${alvoTipo} AND alvo_id = ${alvoId}
          AND participante_id = ${participanteId} AND emoji = ${emoji}
        RETURNING id`) as { id: string }[];
      if (removidas.length > 0) return { ativo: false };
      await sql`INSERT INTO reacoes (id, alvo_tipo, alvo_id, participante_id, emoji)
        VALUES (${randomUUID()}, ${alvoTipo}, ${alvoId}, ${participanteId}, ${emoji})
        ON CONFLICT (alvo_tipo, alvo_id, participante_id, emoji) DO NOTHING`;
      return { ativo: true };
    },
    async reacoesDoAlvo(alvoTipo, alvoId) {
      await migrar();
      const rows = (await sql`SELECT * FROM reacoes
        WHERE alvo_tipo = ${alvoTipo} AND alvo_id = ${alvoId}`) as LinhaR[];
      return rows.map(toR);
    },
    async existeAlvo(alvoTipo, alvoId) {
      await migrar();
      const rows =
        alvoTipo === "copo"
          ? ((await sql`SELECT id FROM copos WHERE id = ${alvoId} LIMIT 1`) as { id: string }[])
          : ((await sql`SELECT id FROM mensagens_feed WHERE id = ${alvoId} LIMIT 1`) as { id: string }[]);
      return rows.length > 0;
    },
    async apagarCopo(id) {
      await migrar();
      const comentarios = (await sql`DELETE FROM mensagens_feed WHERE copo_id = ${id} RETURNING id`) as { id: string }[];
      await sql`DELETE FROM reacoes WHERE alvo_tipo = 'copo' AND alvo_id = ${id}`;
      for (const c of comentarios) {
        await sql`DELETE FROM reacoes WHERE alvo_tipo = 'mensagem' AND alvo_id = ${c.id}`;
      }
      const rows = (await sql`DELETE FROM copos WHERE id = ${id} RETURNING *`) as LinhaC[];
      return rows[0] ? toC(rows[0]) : null;
    },
    async apagarTudo() {
      await migrar();
      await sql`DELETE FROM reacoes`;
      await sql`DELETE FROM mensagens_feed`;
      const rows = (await sql`DELETE FROM copos RETURNING foto`) as { foto: string | null }[];
      await sql`DELETE FROM participantes`;
      return rows.map((r) => r.foto).filter((f): f is string => !!f);
    },
    async ajustes() {
      await migrar();
      const rows = (await sql`SELECT chave, valor FROM ajustes`) as { chave: string; valor: string }[];
      const a: Ajustes = { ...DEFAULTS };
      for (const r of rows) if (r.chave in a) a[r.chave as keyof Ajustes] = Number(r.valor);
      return a;
    },
    async salvarAjustes(novos) {
      await migrar();
      for (const [chave, valor] of Object.entries(novos)) {
        await sql`INSERT INTO ajustes (chave, valor) VALUES (${chave}, ${String(valor)})
          ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`;
      }
      return this.ajustes();
    },
  };
}

// ---------------------------------------------------------------- Arquivo local

type Arquivo = {
  participantes: ParticipanteComToken[];
  copos: Copo[];
  mensagens: MensagemFeed[];
  reacoes: Reacao[];
  ajustes: Partial<Ajustes>;
};

function bancoLocal(): Banco {
  const dir = path.join(process.cwd(), ".data");
  const arquivo = path.join(dir, "db.json");
  let fila: Promise<unknown> = Promise.resolve();

  async function ler(): Promise<Arquivo> {
    try {
      const bruto = JSON.parse(await fs.readFile(arquivo, "utf8")) as Partial<Arquivo>;
      return {
        participantes: Array.isArray(bruto.participantes) ? bruto.participantes : [],
        copos: Array.isArray(bruto.copos) ? bruto.copos : [],
        mensagens: Array.isArray(bruto.mensagens) ? bruto.mensagens : [],
        reacoes: Array.isArray(bruto.reacoes) ? bruto.reacoes : [],
        ajustes: bruto.ajustes ?? {},
      };
    } catch {
      return { participantes: [], copos: [], mensagens: [], reacoes: [], ajustes: {} };
    }
  }
  // Serializa as escritas para não perder registros simultâneos.
  function alterar<T>(fn: (d: Arquivo) => T): Promise<T> {
    const p = fila.then(async () => {
      const d = await ler();
      const r = fn(d);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(arquivo, JSON.stringify(d, null, 2));
      return r;
    });
    fila = p.catch(() => {});
    return p;
  }
  const semToken = (p: ParticipanteComToken): Participante => ({ id: p.id, nome: p.nome, area: p.area, criadoEm: p.criadoEm });

  return {
    criarParticipante: (nome, area) =>
      alterar((d) => {
        const p = { id: randomUUID(), token: novoToken(), nome, area, criadoEm: new Date().toISOString() };
        d.participantes.push(p);
        return p;
      }),
    async participantePorToken(token) {
      const p = (await ler()).participantes.find((x) => x.token === token);
      return p ? semToken(p) : null;
    },
    async participantePorNomeArea(nome, area) {
      const alvoNome = chaveNome(nome);
      const alvoArea = chaveArea(area);
      return (
        (await ler()).participantes.find(
          (p) => chaveNome(p.nome) === alvoNome && chaveArea(p.area) === alvoArea,
        ) ?? null
      );
    },
    async ultimoCopo(participanteId) {
      const meus = (await ler()).copos.filter((c) => c.participanteId === participanteId);
      return meus.at(-1) ?? null;
    },
    registrarCopo: (participanteId, foto, legenda = null) =>
      alterar((d) => {
        const c: Copo = {
          id: randomUUID(),
          participanteId,
          foto,
          ...(legenda ? { legenda } : {}),
          criadoEm: new Date().toISOString(),
        };
        d.copos.push(c);
        return c;
      }),
    async tudo() {
      const d = await ler();
      return { participantes: d.participantes.map(semToken), copos: d.copos };
    },
    async listarFeed() {
      const d = await ler();
      return {
        participantes: d.participantes.map(semToken),
        copos: d.copos,
        mensagens: d.mensagens,
        reacoes: d.reacoes,
      };
    },
    criarMensagem: (participanteId, texto, copoId = null) =>
      alterar((d) => {
        const m: MensagemFeed = {
          id: randomUUID(),
          participanteId,
          texto,
          ...(copoId ? { copoId } : {}),
          criadoEm: new Date().toISOString(),
        };
        d.mensagens.push(m);
        return m;
      }),
    async ultimaMensagem(participanteId) {
      const minhas = (await ler()).mensagens.filter((m) => m.participanteId === participanteId);
      return minhas.at(-1) ?? null;
    },
    alternarReacao: (alvoTipo, alvoId, participanteId, emoji) =>
      alterar((d) => {
        const idx = d.reacoes.findIndex(
          (r) =>
            r.alvoTipo === alvoTipo &&
            r.alvoId === alvoId &&
            r.participanteId === participanteId &&
            r.emoji === emoji,
        );
        if (idx >= 0) {
          d.reacoes.splice(idx, 1);
          return { ativo: false };
        }
        d.reacoes.push({
          id: randomUUID(),
          alvoTipo,
          alvoId,
          participanteId,
          emoji,
          criadoEm: new Date().toISOString(),
        });
        return { ativo: true };
      }),
    async reacoesDoAlvo(alvoTipo, alvoId) {
      return (await ler()).reacoes.filter((r) => r.alvoTipo === alvoTipo && r.alvoId === alvoId);
    },
    async existeAlvo(alvoTipo, alvoId) {
      const d = await ler();
      return alvoTipo === "copo"
        ? d.copos.some((c) => c.id === alvoId)
        : d.mensagens.some((m) => m.id === alvoId);
    },
    apagarCopo: (id) =>
      alterar((d) => {
        const i = d.copos.findIndex((c) => c.id === id);
        if (i < 0) return null;
        const [removido] = d.copos.splice(i, 1);
        const comentariosIds = new Set(d.mensagens.filter((m) => m.copoId === id).map((m) => m.id));
        d.mensagens = d.mensagens.filter((m) => m.copoId !== id);
        d.reacoes = d.reacoes.filter(
          (r) =>
            !(r.alvoTipo === "copo" && r.alvoId === id) &&
            !(r.alvoTipo === "mensagem" && comentariosIds.has(r.alvoId)),
        );
        return removido;
      }),
    apagarTudo: () =>
      alterar((d) => {
        const fotos = d.copos.map((c) => c.foto).filter((f): f is string => !!f);
        d.copos = [];
        d.participantes = [];
        d.mensagens = [];
        d.reacoes = [];
        return fotos;
      }),
    async ajustes() {
      return { ...DEFAULTS, ...(await ler()).ajustes };
    },
    salvarAjustes: (novos) =>
      alterar((d) => {
        d.ajustes = { ...d.ajustes, ...novos };
        return { ...DEFAULTS, ...d.ajustes };
      }),
  };
}

// ----------------------------------------------------------------

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
export const db: Banco = url ? bancoPostgres(url) : bancoLocal();
export const usandoPostgres = !!url;
/** Na Vercel o disco é somente leitura: sem Postgres, nada consegue ser gravado. */
export const bancoConfigurado = usandoPostgres || !process.env.VERCEL;
