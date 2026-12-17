import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

/**
 * Armazenamento das selfies. Usa Vercel Blob (store PRIVADO) quando configurado;
 * caso contrário grava em .data/fotos. Em ambos os casos as fotos são servidas
 * pela rota /api/fotos/<chave>.
 */
const usandoBlob = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const dirLocal = path.join(process.cwd(), ".data", "fotos");

const chaveValida = (chave: string) => /^selfies\/[\w-]+\.jpg$/.test(chave);

export async function salvarFoto(dados: Blob): Promise<string> {
  const chave = `selfies/${Date.now()}-${randomUUID()}.jpg`;
  if (usandoBlob) {
    await put(chave, dados, { access: "private", contentType: "image/jpeg", addRandomSuffix: false });
  } else {
    await fs.mkdir(path.join(dirLocal, "selfies"), { recursive: true });
    await fs.writeFile(path.join(dirLocal, chave), Buffer.from(await dados.arrayBuffer()));
  }
  return chave;
}

export async function lerFoto(chave: string): Promise<ReadableStream | Uint8Array<ArrayBuffer> | null> {
  if (!chaveValida(chave)) return null;
  if (usandoBlob) {
    const r = await get(chave, { access: "private" });
    return r?.stream ?? null;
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
