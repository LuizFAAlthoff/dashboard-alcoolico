"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { comprimirFoto, esquecerToken, hora, lerToken } from "@/lib/cliente";

type Eu = {
  participante: { id: string; nome: string; area: string };
  copos: number;
  ultimoCopo: string | null;
  fotos: string[];
};

const FRASES = [
  "O primeiro a gente nunca esquece. 🍻",
  "Pipeline aquecido. Dados fluindo.",
  "Três copos: amostra estatisticamente relevante.",
  "Você já está acima da mediana da empresa. 📈",
  "Outlier detectado.",
  "Seu gráfico está em tendência de alta.",
  "Isso não é consumo, é big data.",
  "O fígado abriu um chamado no Jira.",
  "Sem viés, só cerveja.",
  "Lendário. Mas bebe uma água também! 💧",
];
/** Dados de quem está neste celular, ou null se não houver cadastro válido. */
async function buscarEu(): Promise<Eu | null> {
  const token = lerToken();
  if (!token) return null;
  const r = await fetch("/api/eu", { headers: { "x-token": token } });
  if (r.status === 404) {
    esquecerToken();
    return null;
  }
  if (!r.ok) throw new Error("Falha ao carregar seus dados.");
  return r.json();
}

const frase = (n: number) => FRASES[Math.min(n, FRASES.length) - 1] ?? FRASES.at(-1)!;

export default function Copo() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [eu, setEu] = useState<Eu | null>(null);
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [estado, setEstado] = useState<"pronto" | "processando" | "enviando" | "sucesso">("pronto");
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const dados = await buscarEu();
    if (dados) setEu(dados);
    else router.replace("/entrar");
  }, [router]);

  useEffect(() => {
    buscarEu().then((dados) => (dados ? setEu(dados) : router.replace("/entrar")));
  }, [router]);

  async function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    setErro(null);
    setEstado("processando");
    try {
      const blob = await comprimirFoto(arquivo);
      if (foto) URL.revokeObjectURL(foto.url);
      setFoto({ blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      setErro((e as Error).message);
    }
    setEstado("pronto");
  }

  async function registrar() {
    if (!foto) return;
    setErro(null);
    setEstado("enviando");
    try {
      const form = new FormData();
      form.append("foto", foto.blob, "selfie.jpg");
      const r = await fetch("/api/copos", { method: "POST", headers: { "x-token": lerToken() ?? "" }, body: form });
      const dados = await r.json();
      if (!r.ok) throw new Error(dados.erro ?? "Não deu para registrar.");
      URL.revokeObjectURL(foto.url);
      setFoto(null);
      setEstado("sucesso");
      navigator.vibrate?.(200);
      await carregar();
    } catch (e) {
      setErro((e as Error).message);
      setEstado("pronto");
    }
  }

  function trocarPessoa() {
    if (!confirm("Sair deste celular? Seus copos continuam registrados, mas você precisará se cadastrar de novo.")) return;
    esquecerToken();
    router.replace("/entrar");
  }

  if (!eu) {
    return <main className="flex flex-1 items-center justify-center text-suave">Carregando...</main>;
  }

  const abrirCamera = () => input.current?.click();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-8">
      <header className="flex items-start justify-between">
        <div>
          <p className="text-sm text-suave">Olá,</p>
          <h1 className="text-2xl font-bold">{eu.participante.nome}</h1>
          <p className="text-sm text-suave">{eu.participante.area}</p>
        </div>
        <div className="text-right">
          <p className="tabular text-5xl font-bold text-cerveja">{eu.copos}</p>
          <p className="text-sm text-suave">{eu.copos === 1 ? "copo" : "copos"}</p>
        </div>
      </header>

      <input ref={input} type="file" accept="image/*" capture="user" className="hidden" onChange={escolher} />

      {foto ? (
        <section className="space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto.url} alt="Sua selfie" className="aspect-[3/4] w-full rounded-2xl object-cover" />
          <button
            onClick={registrar}
            disabled={estado === "enviando"}
            className="w-full rounded-2xl bg-cerveja py-5 text-xl font-bold text-black disabled:opacity-50"
          >
            {estado === "enviando" ? "Registrando..." : "Registrar copo 🍺"}
          </button>
          <button onClick={abrirCamera} className="w-full py-2 text-suave underline">
            Tirar outra foto
          </button>
        </section>
      ) : (
        <section className="flex flex-1 flex-col justify-center gap-4">
          {estado === "sucesso" && (
            <div className="rounded-2xl border border-cerveja/40 bg-cerveja/10 p-5 text-center">
              <p className="text-lg font-semibold">Copo nº {eu.copos} registrado!</p>
              <p className="text-espuma/80">{frase(eu.copos)}</p>
            </div>
          )}
          <button
            onClick={abrirCamera}
            disabled={estado === "processando"}
            className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-full bg-cerveja text-black shadow-[0_0_80px_-10px] shadow-cerveja/60 transition active:scale-95 disabled:opacity-50"
          >
            <span className="text-7xl">🍺</span>
            <span className="text-2xl font-bold">{estado === "processando" ? "Processando..." : "Peguei mais uma!"}</span>
            <span className="text-sm opacity-70">tire uma selfie com o copo</span>
          </button>
          {eu.ultimoCopo && <p className="text-center text-sm text-suave">Último copo às {hora(eu.ultimoCopo)}</p>}
        </section>
      )}

      {erro && <p className="rounded-lg bg-red-500/15 px-4 py-3 text-sm text-red-300">{erro}</p>}

      {eu.fotos.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-suave">Sua evolução até agora</h2>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {eu.fotos.map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f} src={f} alt="" className="size-16 flex-none rounded-lg object-cover" />
            ))}
          </div>
        </section>
      )}

      <footer className="flex justify-between text-sm text-suave">
        <Link href="/" className="underline">
          Ver o dashboard
        </Link>
        <button onClick={trocarPessoa} className="underline">
          Não sou {eu.participante.nome.split(" ")[0]}
        </button>
      </footer>
    </main>
  );
}
