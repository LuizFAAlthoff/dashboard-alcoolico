"use client";

import { useSyncExternalStore } from "react";

const CHAVE = "dashboard-alcoolico:token";

export const lerToken = () => (typeof window === "undefined" ? null : localStorage.getItem(CHAVE));
export const salvarToken = (t: string) => localStorage.setItem(CHAVE, t);
export const esquecerToken = () => localStorage.removeItem(CHAVE);

const assinarStorage = (avisar: () => void) => {
  window.addEventListener("storage", avisar);
  return () => window.removeEventListener("storage", avisar);
};

/**
 * Token do participante salvo neste aparelho.
 * `undefined` enquanto ainda não dá para saber (renderização no servidor), `null` se não houver cadastro.
 */
export function useToken(): string | null | undefined {
  return useSyncExternalStore(assinarStorage, lerToken, () => undefined);
}

/** Reduz a foto no próprio celular antes de enviar (lado maior = `max` px, JPEG). */
export async function comprimirFoto(arquivo: File, max = 900, qualidade = 0.8): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" }).catch(() => null);
  const fonte: CanvasImageSource & { width: number; height: number } =
    bitmap ?? (await carregarImagem(arquivo));
  const escala = Math.min(1, max / Math.max(fonte.width, fonte.height));
  const w = Math.round(fonte.width * escala);
  const h = Math.round(fonte.height * escala);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(fonte, 0, 0, w, h);
  bitmap?.close();
  return new Promise((ok, erro) =>
    canvas.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao processar a foto"))), "image/jpeg", qualidade),
  );
}

function carregarImagem(arquivo: File): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error("Não consegui abrir a foto"));
    img.src = URL.createObjectURL(arquivo);
  });
}

export const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export const num = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

/**
 * Lê a resposta de uma rota da API como JSON sem quebrar quando o corpo vem vazio ou em HTML
 * (ex.: erro 500 da plataforma ou 413 por foto grande). Lança Error com mensagem legível se !ok.
 */
export async function lerResposta<T = Record<string, unknown>>(r: Response): Promise<T> {
  const texto = await r.text();
  let dados: (T & { erro?: string }) | null = null;
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    dados = null;
  }
  if (!r.ok) {
    if (dados?.erro) throw new Error(dados.erro);
    if (r.status === 413) throw new Error("A foto ficou grande demais para enviar. Tente de novo.");
    throw new Error(`Erro no servidor (HTTP ${r.status}). Tente de novo em instantes.`);
  }
  if (dados === null) throw new Error("O servidor respondeu vazio. Tente de novo.");
  return dados;
}
