"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { LinhaDoTempo } from "@/lib/stats";
import { hora } from "@/lib/cliente";

const PASSO_MS = 1400; // tempo entre uma foto e a próxima na apresentação
const PAUSA_FINAL_MS = 3500; // tempo parado na última foto antes de trocar de pessoa

export default function LinhaDoTempoPage() {
  const [dados, setDados] = useState<LinhaDoTempo | null>(null);
  const [apresentando, setApresentando] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/linha-do-tempo", { cache: "no-store" })
      .then((r) => r.json())
      .then(setDados)
      .catch(() => setDados([]));
  }, []);

  if (!dados) return <main className="flex flex-1 items-center justify-center text-suave">Carregando...</main>;

  if (apresentando !== null && dados.length) {
    return <Apresentacao pessoas={dados} inicio={apresentando} sair={() => setApresentando(null)} />;
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-6 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Linha do tempo 📸</h1>
          <p className="text-suave">A evolução facial de cada participante ao longo da noite, copo a copo.</p>
        </div>
        <div className="flex gap-3">
          <Link href="/dashboard" className="rounded-xl border border-borda px-4 py-2.5 text-suave hover:text-foreground">
            Voltar ao dashboard
          </Link>
          <button
            onClick={() => setApresentando(0)}
            disabled={!dados.length}
            className="rounded-xl bg-cerveja px-5 py-2.5 font-semibold text-black disabled:opacity-40"
          >
            ▶ Modo apresentação
          </button>
        </div>
      </header>

      {!dados.length && <p className="py-20 text-center text-suave">Nenhuma selfie registrada ainda.</p>}

      {dados.map((p, i) => (
        <section key={p.id} className="space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold">
              {p.nome} <span className="text-base font-normal text-suave">· {p.area}</span>
            </h2>
            <button onClick={() => setApresentando(i)} className="text-sm text-suave underline hover:text-foreground">
              apresentar a partir daqui
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {p.fotos.map((f) => (
              <figure key={f.id} className="w-36 flex-none space-y-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.foto} alt={`${p.nome}, copo ${f.n}`} loading="lazy" className="aspect-[3/4] w-full rounded-xl object-cover" />
                <figcaption className="text-center text-sm text-suave tabular">
                  Copo {f.n} · {hora(f.criadoEm)}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

function Apresentacao({ pessoas, inicio, sair }: { pessoas: LinhaDoTempo; inicio: number; sair: () => void }) {
  const [idx, setIdx] = useState(inicio);
  const [visiveis, setVisiveis] = useState(1);
  const [pausado, setPausado] = useState(false);
  const p = pessoas[idx];

  const ir = useCallback(
    (delta: number) => {
      setIdx((i) => (i + delta + pessoas.length) % pessoas.length);
      setVisiveis(1);
    },
    [pessoas.length],
  );

  // Revela as fotos uma a uma e depois passa para a próxima pessoa.
  useEffect(() => {
    if (pausado) return;
    const terminou = visiveis >= p.fotos.length;
    const t = setTimeout(() => (terminou ? ir(1) : setVisiveis((v) => v + 1)), terminou ? PAUSA_FINAL_MS : PASSO_MS);
    return () => clearTimeout(t);
  }, [visiveis, p.fotos.length, pausado, ir]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") sair();
      else if (e.key === "ArrowRight") ir(1);
      else if (e.key === "ArrowLeft") ir(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setPausado((x) => !x);
      }
    };
    window.addEventListener("keydown", tecla);
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => {
      window.removeEventListener("keydown", tecla);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [ir, sair]);

  // Até 8 fotos aparecem lado a lado; acima disso, mostra as 8 mais recentes já reveladas.
  const reveladas = p.fotos.slice(0, visiveis);
  const naTela = reveladas.slice(-8);

  return (
    <main className="fixed inset-0 flex flex-col bg-background px-10 py-8">
      <header className="flex items-end justify-between">
        <div>
          <p className="text-suave">
            {idx + 1} de {pessoas.length}
          </p>
          <h1 className="text-5xl font-bold">{p.nome}</h1>
          <p className="text-xl text-suave">{p.area}</p>
        </div>
        <div className="text-right">
          <p className="tabular text-7xl font-bold text-cerveja">{reveladas.at(-1)?.n ?? 0}</p>
          <p className="text-suave">
            de {p.total} {p.total === 1 ? "copo" : "copos"}
          </p>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-5 py-8">
        {naTela.map((f, i) => (
          <figure
            key={f.id}
            className="flex h-full max-h-[70vh] min-w-0 flex-col items-center gap-3 transition-all duration-500"
            style={{ opacity: i === naTela.length - 1 ? 1 : 0.85 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.foto} alt={`${p.nome}, copo ${f.n}`} className="min-h-0 flex-1 rounded-2xl object-contain" />
            <figcaption className="text-lg text-suave tabular">
              Copo {f.n} · {hora(f.criadoEm)}
            </figcaption>
          </figure>
        ))}
      </div>

      <footer className="flex items-center justify-between text-sm text-suave">
        <span>← → navegar · espaço {pausado ? "continua" : "pausa"} · Esc sai</span>
        <div className="flex gap-2">
          <button onClick={() => ir(-1)} className="rounded-lg border border-borda px-3 py-1.5">←</button>
          <button onClick={() => setPausado((x) => !x)} className="rounded-lg border border-borda px-3 py-1.5">
            {pausado ? "▶" : "❚❚"}
          </button>
          <button onClick={() => ir(1)} className="rounded-lg border border-borda px-3 py-1.5">→</button>
          <button onClick={sair} className="rounded-lg border border-borda px-3 py-1.5">Sair</button>
        </div>
      </footer>
    </main>
  );
}
