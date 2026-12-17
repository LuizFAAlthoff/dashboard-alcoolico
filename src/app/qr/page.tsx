"use client";

import { QrEntrada, useUrlEntrada } from "@/components/QrEntrada";

/** Página para imprimir e colar perto do barril / geladeira. */
export default function Qr() {
  const url = useUrlEntrada();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-white p-10 text-center text-black print:p-0">
      <div className="space-y-2">
        <p className="text-7xl">🍺</p>
        <h1 className="text-5xl font-bold">Dashboard Alcoólico</h1>
        <p className="text-2xl">Pegou cerveja? Registre no dashboard!</p>
      </div>
      <QrEntrada tamanho={360} />
      <ol className="space-y-1 text-xl">
        <li>1. Aponte a câmera do celular para o QR code</li>
        <li>2. Cadastre seu nome e sua área</li>
        <li>3. A cada copo, tire uma selfie 📸</li>
      </ol>
      <p className="font-mono text-lg text-neutral-500">{url}</p>
      <button onClick={() => window.print()} className="rounded-xl bg-black px-6 py-3 text-white print:hidden">
        Imprimir
      </button>
    </main>
  );
}
