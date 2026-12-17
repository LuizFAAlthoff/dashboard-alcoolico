import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { DEFAULTS } from "./config";
import type { Ajustes, Copo, Participante, ParticipanteComToken } from "./types";

/**
 * Camada de dados. Usa Postgres (Neon) quando DATABASE_URL/POSTGRES_URL existe;
 * caso contrário grava num arquivo JSON local em .data/ (bom para desenvolvimento).
 */
interface Banco {
  criarParticipante(nome: string, area: string): Promise<ParticipanteComToken>;
  participantePorToken(token: string): Promise<Participante | null>;
  ultimoCopo(participanteId: string): Promise<Copo | null>;
  registrarCopo(participanteId: string, foto: string | null): Promise<Copo>;
  tudo(): Promise<{ participantes: Participante[]; copos: Copo[] }>;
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
        criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS copos_participante ON copos(participante_id, criado_em)`;
      await sql`CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)`;
    })().catch((e) => {
      pronto = null;
      throw e;
    }));

  type LinhaP = { id: string; nome: string; area: string; criado_em: string | Date };
  type LinhaC = { id: string; participante_id: string; foto: string | null; criado_em: string | Date };
  const iso = (d: string | Date) => new Date(d).toISOString();
  const toP = (r: LinhaP): Participante => ({ id: r.id, nome: r.nome, area: r.area, criadoEm: iso(r.criado_em) });
  const toC = (r: LinhaC): Copo => ({
    id: r.id,
    participanteId: r.participante_id,
    foto: r.foto,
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
    async ultimoCopo(participanteId) {
      await migrar();
      const rows = (await sql`SELECT * FROM copos WHERE participante_id = ${participanteId}
        ORDER BY criado_em DESC LIMIT 1`) as LinhaC[];
      return rows[0] ? toC(rows[0]) : null;
    },
    async registrarCopo(participanteId, foto) {
      await migrar();
      const rows = (await sql`INSERT INTO copos (id, participante_id, foto)
        VALUES (${randomUUID()}, ${participanteId}, ${foto}) RETURNING *`) as LinhaC[];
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
    async apagarCopo(id) {
      await migrar();
      const rows = (await sql`DELETE FROM copos WHERE id = ${id} RETURNING *`) as LinhaC[];
      return rows[0] ? toC(rows[0]) : null;
    },
    async apagarTudo() {
      await migrar();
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
  ajustes: Partial<Ajustes>;
};

function bancoLocal(): Banco {
  const dir = path.join(process.cwd(), ".data");
  const arquivo = path.join(dir, "db.json");
  let fila: Promise<unknown> = Promise.resolve();

  async function ler(): Promise<Arquivo> {
    try {
      return JSON.parse(await fs.readFile(arquivo, "utf8"));
    } catch {
      return { participantes: [], copos: [], ajustes: {} };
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
    async ultimoCopo(participanteId) {
      const meus = (await ler()).copos.filter((c) => c.participanteId === participanteId);
      return meus.at(-1) ?? null;
    },
    registrarCopo: (participanteId, foto) =>
      alterar((d) => {
        const c = { id: randomUUID(), participanteId, foto, criadoEm: new Date().toISOString() };
        d.copos.push(c);
        return c;
      }),
    async tudo() {
      const d = await ler();
      return { participantes: d.participantes.map(semToken), copos: d.copos };
    },
    apagarCopo: (id) =>
      alterar((d) => {
        const i = d.copos.findIndex((c) => c.id === id);
        return i >= 0 ? d.copos.splice(i, 1)[0] : null;
      }),
    apagarTudo: () =>
      alterar((d) => {
        const fotos = d.copos.map((c) => c.foto).filter((f): f is string => !!f);
        d.copos = [];
        d.participantes = [];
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
