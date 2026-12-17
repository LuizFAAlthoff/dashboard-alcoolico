"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";

/** QR code que leva para /entrar no endereço atual do site. */
export function QrEntrada({ tamanho = 160, className = "" }: { tamanho?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const origem = useOrigem();
  const url = origem ? `${origem}/entrar` : "";

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { width: tamanho * 2, margin: 1, color: { dark: "#000000", light: "#ffffff" } })
      .then(setSrc)
      .catch(() => {});
  }, [tamanho, url]);

  if (!src) return <div style={{ width: tamanho, height: tamanho }} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={tamanho} height={tamanho} alt={`QR code para ${url}`} className={className} />
  );
}

const semAssinatura = () => () => {};

/** Origem do site (ex.: https://meusite.vercel.app); vazio durante a renderização no servidor. */
function useOrigem() {
  return useSyncExternalStore(semAssinatura, () => window.location.origin, () => "");
}

export function useUrlEntrada() {
  const host = useSyncExternalStore(semAssinatura, () => window.location.host, () => "");
  return host ? `${host}/entrar` : "";
}
