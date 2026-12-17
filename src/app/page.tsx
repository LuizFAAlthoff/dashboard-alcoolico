"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salvarToken, useToken } from "@/lib/cliente";

export default function Cadastro() {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [area, setArea] = useState("");
  const [areas, setAreas] = useState<string[]>([]);
  const [aceito, setAceito] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const token = useToken();

  // Quem já se cadastrou neste celular (cadastro salvo no localStorage) vai direto para o dashboard.
  useEffect(() => {
    if (token) router.replace("/dashboard");
  }, [token, router]);

  useEffect(() => {
    fetch("/api/areas")
      .then((r) => r.json())
      .then(setAreas)
      .catch(() => {});
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/participantes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, area }),
      });
      const dados = await r.json();
      if (!r.ok) throw new Error(dados.erro ?? "Algo deu errado.");
      salvarToken(dados.token);
      router.replace("/dashboard");
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  }

  if (token !== null) {
    return <main className="flex flex-1 items-center justify-center text-suave">Carregando...</main>;
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-10">
      <header className="space-y-3 text-center">
        <div className="text-6xl">🍺</div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard Alcoólico</h1>
        <p className="text-suave">
          Entre para a base de dados mais importante do ano. Cada copo vira um registro, cada registro vira
          KPI.
        </p>
      </header>

      <form onSubmit={enviar} className="space-y-5">
        <label className="block space-y-2">
          <span className="text-sm font-medium">Seu nome</span>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            autoComplete="given-name"
            maxLength={40}
            required
            placeholder="Como o pessoal te chama"
            className="w-full rounded-xl border border-borda bg-painel px-4 py-3 text-lg outline-none focus:border-cerveja"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">Área / time</span>
          <input
            value={area}
            onChange={(e) => setArea(e.target.value)}
            list="areas"
            maxLength={40}
            required
            placeholder="Ex.: Engenharia de Dados"
            className="w-full rounded-xl border border-borda bg-painel px-4 py-3 text-lg outline-none focus:border-cerveja"
          />
          <datalist id="areas">
            {areas.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          {areas.length > 0 && (
            <span className="block text-xs text-suave">Se sua área já aparecer na lista, escolha ela.</span>
          )}
        </label>

        <label className="flex items-start gap-3 rounded-xl border border-borda bg-painel p-4 text-sm text-suave">
          <input
            type="checkbox"
            checked={aceito}
            onChange={(e) => setAceito(e.target.checked)}
            className="mt-0.5 size-5 accent-cerveja"
          />
          <span>
            Entendo que meu nome e as selfies que eu tirar vão aparecer no telão e na linha do tempo da festa, e
            que tudo será apagado alguns dias depois.
          </span>
        </label>

        {erro && <p className="rounded-lg bg-red-500/15 px-4 py-3 text-sm text-red-300">{erro}</p>}

        <button
          disabled={!aceito || enviando}
          className="w-full rounded-xl bg-cerveja py-4 text-lg font-semibold text-black transition disabled:opacity-40"
        >
          {enviando ? "Entrando..." : "Entrar na dinâmica"}
        </button>
      </form>

      <p className="text-center text-xs text-suave">Beba com moderação. Se for dirigir, chame um carro. 🚕</p>
    </main>
  );
}
