import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { chaveEvento } from "./acesso-evento";

/**
 * Armazenamento das selfies. Usa Vercel Blob (store PRIVADO) quando configurado;
 * caso contrário grava em .data/fotos. Em ambos os casos as fotos são servidas
 * pela rota /api/fotos/<chave>.
 */
export const usandoBlob = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const dirLocal = process.env.CHOPP_DATA_DIR
  ? path.resolve(/* turbopackIgnore: true */ process.env.CHOPP_DATA_DIR, "fotos")
  : path.join(process.cwd(), ".data", "fotos");

/** Na Vercel o disco é somente leitura: sem Blob configurado, não há onde guardar as fotos. */
export const fotosConfiguradas = usandoBlob || !process.env.VERCEL;

const chaveValida = (chave: string) => /^selfies\/[\w-]+\.jpg$/.test(chave);

// O store pode ter sido criado como privado (recomendado) ou público. Tentamos o modo
// preferido e, se o store recusar, o outro; o modo que funcionou fica lembrado.
type Acesso = "private" | "public";
let acessoBlob: Acesso | null = process.env.BLOB_ACCESS === "public" ? "public" : null;
const ordemAcesso = (): Acesso[] =>
  chaveEvento() ? ["private"] : acessoBlob ? [acessoBlob, acessoBlob === "private" ? "public" : "private"] : ["private", "public"];

export async function salvarFoto(dados: Blob): Promise<string> {
  const chave = `selfies/${Date.now()}-${randomUUID()}.jpg`;
  if (usandoBlob) {
    let primeiroErro: unknown;
    for (const access of ordemAcesso()) {
      try {
        await put(chave, dados, { access, contentType: "image/jpeg", addRandomSuffix: false });
        acessoBlob = access;
        return chave;
      } catch (e) {
        primeiroErro ??= e;
        console.error(`[fotos] put com access=${access} falhou:`, e);
      }
    }
    throw primeiroErro;
  }
  if (!fotosConfiguradas) throw new Error("Armazenamento de fotos não configurado (conecte um Blob store ao projeto).");
  await fs.mkdir(path.join(dirLocal, "selfies"), { recursive: true });
  await fs.writeFile(path.join(dirLocal, chave), Buffer.from(await dados.arrayBuffer()));
  return chave;
}

export async function lerFoto(chave: string): Promise<ReadableStream | Uint8Array<ArrayBuffer> | null> {
  if (!chaveValida(chave)) return null;
  if (usandoBlob) {
    for (const access of ordemAcesso()) {
      try {
        const r = await get(chave, { access });
        if (r?.stream) {
          acessoBlob = access;
          return r.stream;
        }
      } catch (e) {
        console.error(`[fotos] get com access=${access} falhou:`, e);
      }
    }
    return null;
  }
  try {
    return new Uint8Array(await fs.readFile(path.join(dirLocal, chave)));
  } catch {
    return null;
  }
}

export async function apagarFotos(chaves: string[]): Promise<void> {
  const validas = chaves.filter(chaveValida);
  if (!validas.length) return;
  if (usandoBlob) {
    for (let i = 0; i < validas.length; i += 500) await del(validas.slice(i, i + 500));
  } else {
    await Promise.all(validas.map((c) => fs.rm(path.join(dirLocal, c), { force: true })));
  }
}

export const fotoUrl = (chave: string | null) => (chave ? `/api/fotos/${chave}` : null);
