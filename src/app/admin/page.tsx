"use client";

import { useEffect, useState } from "react";
import { hora, lerResposta } from "@/lib/cliente";
import type { Ajustes } from "@/lib/types";

type CopoAdmin = { id: string; nome: string; foto: string | null; criadoEm: string };
type Estado = { ajustes: Ajustes; participantes: number; copos: CopoAdmin[] };

const CHAVE_SENHA = "dashboard-alcoolico:admin";

export default function Admin() {
  const [senha, setSenha] = useState("");
  const [estado, setEstado] = useState<Estado | null>(null);
  const [copoMl, setCopoMl] = useState("");
  const [estoque, setEstoque] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function chamar(corpo: object, s = senha) {
    const r = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": s },
      body: JSON.stringify(corpo),
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return lerResposta<any>(r);
  }

  function aplicar(dados: Estado, s: string) {
    setEstado(dados);
    setSenha(s);
    setCopoMl(String(dados.ajustes.copoMl));
    setEstoque(String(dados.ajustes.estoqueLitros));
    sessionStorage.setItem(CHAVE_SENHA, s);
    setMsg(null);
  }

  async function carregar(s = senha) {
    try {
      aplicar(await chamar({ acao: "listar" }, s), s);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  useEffect(() => {
    const salva = sessionStorage.getItem(CHAVE_SENHA);
    if (!salva) return;
    chamar({ acao: "listar" }, salva)
      .then((dados: Estado) => aplicar(dados, salva))
      .catch(() => sessionStorage.removeItem(CHAVE_SENHA));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function acao(corpo: object, sucesso: string) {
    try {
      await chamar(corpo);
      setMsg(sucesso);
      await carregar();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  if (!estado) {
    return (
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 px-6">
        <h1 className="text-2xl font-bold">Admin</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            carregar();
          }}
          className="space-y-3"
        >
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Senha de admin"
            className="w-full rounded-xl border border-borda bg-painel px-4 py-3 outline-none focus:border-cerveja"
          />
          <button className="w-full rounded-xl bg-cerveja py-3 font-semibold text-black">Entrar</button>
        </form>
        {msg && <p className="text-sm text-red-300">{msg}</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 px-6 py-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin</h1>
        <p className="text-suave">
          {estado.participantes} participantes · {estado.copos.length} copos
        </p>
      </header>

      {msg && <p className="rounded-lg bg-white/5 px-4 py-3 text-sm">{msg}</p>}

      <section className="space-y-3 rounded-2xl border border-borda bg-painel p-5">
        <h2 className="font-semibold">Ajustes</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            acao({ acao: "ajustes", copoMl: Number(copoMl), estoqueLitros: Number(estoque) }, "Ajustes salvos.");
          }}
          className="flex flex-wrap items-end gap-4"
        >
          <label className="space-y-1 text-sm">
            <span className="text-suave">Tamanho do copo (ml)</span>
            <input value={copoMl} onChange={(e) => setCopoMl(e.target.value)} type="number" min={1}
              className="block w-36 rounded-lg border border-borda bg-background px-3 py-2" />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-suave">Estoque total (litros)</span>
            <input value={estoque} onChange={(e) => setEstoque(e.target.value)} type="number" min={0}
              className="block w-36 rounded-lg border border-borda bg-background px-3 py-2" />
          </label>
          <button className="rounded-lg bg-cerveja px-4 py-2 font-semibold text-black">Salvar</button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Copos registrados (mais recentes primeiro)</h2>
        <ul className="divide-y divide-borda rounded-2xl border border-borda bg-painel">
          {estado.copos.map((c) => (
            <li key={c.id} className="flex items-center gap-4 px-4 py-2">
              {c.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.foto} alt="" className="size-12 rounded-lg object-cover" />
              ) : (
                <span className="size-12 rounded-lg bg-borda" />
              )}
              <span className="flex-1">{c.nome}</span>
              <span className="tabular text-suave">{hora(c.criadoEm)}</span>
              <button
                onClick={() => confirm(`Apagar este copo de ${c.nome}?`) && acao({ acao: "apagarCopo", id: c.id }, "Copo apagado.")}
                className="rounded-lg border border-red-500/40 px-3 py-1 text-sm text-red-300"
              >
                Apagar
              </button>
            </li>
          ))}
          {!estado.copos.length && <li className="px-4 py-6 text-center text-suave">Nenhum copo ainda.</li>}
        </ul>
      </section>

      <section className="space-y-3 rounded-2xl border border-red-500/40 p-5">
        <h2 className="font-semibold text-red-300">Apagar tudo (depois da festa)</h2>
        <p className="text-sm text-suave">
          Remove todos os participantes, copos e selfies de forma definitiva. Não dá para desfazer.
        </p>
        <button
          onClick={() => {
            const c = prompt('Para confirmar, digite "APAGAR TUDO"');
            if (c) acao({ acao: "apagarTudo", confirmacao: c }, "Tudo apagado.");
          }}
          className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white"
        >
          Apagar todos os dados
        </button>
      </section>
    </main>
  );
}
