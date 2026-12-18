"use client";

import { ArrowLeft, CheckCircle2, CircleAlert, ImageIcon, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { hora, lerResposta, num } from "@/lib/cliente";
import { RESERVA_LITROS } from "@/lib/config";
import type { Ajustes } from "@/lib/types";
import { cn } from "@/lib/utils";

type CopoAdmin = { id: string; nome: string; foto: string | null; criadoEm: string; volumeMl?: number | null };
type Estado = { ajustes: Ajustes; participantes: number; copos: CopoAdmin[] };
type Exclusao = { tipo: "copo"; copo: CopoAdmin } | { tipo: "todos" };
const CHAVE_SENHA = "dashboard-alcoolico:admin";

async function chamar<T>(senha: string, corpo: object, signal?: AbortSignal) {
  const resposta = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": senha },
    body: JSON.stringify(corpo),
    signal,
  });
  return lerResposta<T>(resposta);
}

export default function Admin() {
  const [senha, setSenha] = useState("");
  const [estado, setEstado] = useState<Estado | null>(null);
  const [copoMl, setCopoMl] = useState("");
  const [estoque, setEstoque] = useState("");
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [listaCompleta, setListaCompleta] = useState(false);
  const [exclusao, setExclusao] = useState<Exclusao | null>(null);
  const [confirmacao, setConfirmacao] = useState("");
  const operacao = useRef(false);
  const gatilho = useRef<HTMLButtonElement | null>(null);
  const tituloCopos = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const salva = sessionStorage.getItem(CHAVE_SENHA);
    if (!salva) return;
    const controle = new AbortController();
    chamar<Estado>(salva, { acao: "listar" }, controle.signal)
      .then((dados) => {
        if (controle.signal.aborted || operacao.current) return;
        setEstado(dados);
        setSenha(salva);
        setCopoMl(String(dados.ajustes.copoMl));
        setEstoque(String(dados.ajustes.estoqueLitros));
      })
      .catch(() => { if (!controle.signal.aborted && !operacao.current) sessionStorage.removeItem(CHAVE_SENHA); });
    return () => controle.abort();
  }, []);

  async function executar(acao: () => Promise<void>) {
    if (operacao.current) return;
    operacao.current = true;
    setOcupado(true);
    setMensagem(null);
    try {
      await acao();
    } catch (erro) {
      setMensagem({ texto: erro instanceof TypeError ? "Confira a conexão e tente novamente." : (erro as Error).message, erro: true });
    } finally {
      operacao.current = false;
      setOcupado(false);
    }
  }

  function entrar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const chave = String(new FormData(evento.currentTarget).get("senha") ?? "");
    void executar(async () => {
      const dados = await chamar<Estado>(chave, { acao: "listar" });
      setEstado(dados);
      setSenha(chave);
      setCopoMl(String(dados.ajustes.copoMl));
      setEstoque(String(dados.ajustes.estoqueLitros));
      sessionStorage.setItem(CHAVE_SENHA, chave);
    });
  }

  function salvar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    void executar(async () => {
      const { ajustes } = await chamar<{ ajustes: Ajustes }>(senha, { acao: "ajustes", copoMl: Number(copoMl), estoqueLitros: Number(estoque) });
      setEstado((anterior) => anterior && { ...anterior, ajustes });
      setMensagem({ texto: "Ajustes salvos." });
    });
  }

  function liberarReserva() {
    void executar(async () => {
      const { ajustes } = await chamar<{ ajustes: Ajustes }>(senha, { acao: "liberarReserva" });
      setEstado((anterior) => anterior && { ...anterior, ajustes });
      setMensagem({ texto: `Reserva liberada. Estoque disponível para o evento: ${num(ajustes.estoqueLitros + RESERVA_LITROS)} L.` });
    });
  }

  function abrirExclusao(acao: Exclusao, botao: HTMLButtonElement) {
    gatilho.current = botao;
    setConfirmacao("");
    setExclusao(acao);
  }

  function excluir() {
    if (!exclusao || (exclusao.tipo === "todos" && confirmacao !== "APAGAR TUDO")) return;
    const acao = exclusao;
    setExclusao(null);
    void executar(async () => {
      if (acao.tipo === "todos") {
        await chamar(senha, { acao: "apagarTudo", confirmacao });
        setEstado((anterior) => anterior && {
          ...anterior, copos: [], participantes: 0, ajustes: { ...anterior.ajustes, reservaLiberada: false },
        });
        setMensagem({ texto: "Participantes, copos e selfies apagados." });
      } else {
        const { ok } = await chamar<{ ok: boolean }>(senha, { acao: "apagarCopo", id: acao.copo.id });
        setEstado((anterior) => anterior && { ...anterior, copos: anterior.copos.filter((copo) => copo.id !== acao.copo.id) });
        setMensagem({ texto: ok ? "Copo apagado." : "Este copo já havia sido removido." });
      }
      tituloCopos.current?.focus();
    });
  }

  const retorno = <Link href="/dashboard" className={cn(buttonVariants({ size: "touch", variant: "ghost" }), "-ml-2 w-fit px-2 text-muted-foreground")}><ArrowLeft className="size-5" aria-hidden="true" /> Painel</Link>;
  const aviso = mensagem && (
    <Alert variant={mensagem.erro ? "destructive" : "default"} role={mensagem.erro ? "alert" : "status"} className="p-3">
      {mensagem.erro ? <CircleAlert aria-hidden="true" /> : <CheckCircle2 className="text-success" aria-hidden="true" />}
      <AlertDescription>{mensagem.texto}</AlertDescription>
    </Alert>
  );

  if (!estado) return (
    <main className="mx-auto w-full max-w-[512px] space-y-6 px-4 py-5 sm:px-6 sm:py-8">
      {retorno}
      <div><h1 className="text-[28px]/[34px] font-[650] tracking-tight">Administração</h1><p className="mt-1 text-muted-foreground">Acesso da organização da festa.</p></div>
      <Card className="border border-border ring-0"><CardContent>
        <form onSubmit={entrar} className="space-y-4" aria-busy={ocupado}>
          <Field className="gap-2"><FieldLabel htmlFor="senha-admin">Senha de administração</FieldLabel><Input id="senha-admin" name="senha" type="password" autoComplete="current-password" required className="h-12 bg-background px-3 text-base md:text-base" /></Field>
          {aviso}
          <Button size="action" type="submit" disabled={ocupado} className="w-full">{ocupado && <Spinner aria-hidden="true" />}Entrar</Button>
        </form>
      </CardContent></Card>
    </main>
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
      <header className="space-y-2 border-b border-border pb-4">
        {retorno}<h1 className="text-[28px]/[34px] font-[650] tracking-tight">Administração</h1>
        <p className="text-sm text-muted-foreground tabular-nums">{num(estado.participantes)} participantes · {num(estado.copos.length)} copos registrados</p>
      </header>
      {aviso}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)] lg:grid-rows-[auto_1fr]">
          <Card className="border border-border ring-0" role="region" aria-labelledby="ajustes">
            <CardHeader><h2 id="ajustes" className="text-lg font-semibold">Ajustes da festa</h2></CardHeader>
            <CardContent>
              <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2" aria-busy={ocupado}>
                <Field className="gap-2"><FieldLabel htmlFor="copo-ml">Copo normal (ml)</FieldLabel><Input id="copo-ml" value={copoMl} onChange={(e) => setCopoMl(e.target.value)} type="number" inputMode="decimal" min={1} max={2000} step="any" required className="h-12 bg-background px-3 text-base md:text-base" /></Field>
                <Field className="gap-2"><FieldLabel htmlFor="estoque-litros">Estoque inicial (L)</FieldLabel><Input id="estoque-litros" value={estoque} onChange={(e) => setEstoque(e.target.value)} type="number" inputMode="decimal" min={0} max={100000} step="any" required className="h-12 bg-background px-3 text-base md:text-base" /></Field>
                <Button size="action" type="submit" disabled={ocupado} className="sm:col-span-2 sm:justify-self-start">Salvar ajustes</Button>
              </form>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <p className="text-sm text-muted-foreground">
                  {estado.ajustes.reservaLiberada
                    ? `Reserva liberada · ${num(estado.ajustes.estoqueLitros + RESERVA_LITROS)} L no total`
                    : `${RESERVA_LITROS} L em reserva`}
                </p>
                {!estado.ajustes.reservaLiberada && (
                  <Button type="button" variant="outline" size="touch" disabled={ocupado} onClick={liberarReserva}>
                    Liberar {RESERVA_LITROS} L
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        <Card className="min-w-0 border border-border ring-0 lg:col-start-2 lg:row-span-2 lg:row-start-1" role="region" aria-labelledby="copos-admin">
          <CardHeader><h2 ref={tituloCopos} id="copos-admin" tabIndex={-1} className="text-lg font-semibold">Copos registrados</h2><p className="text-muted-foreground">Mais recentes primeiro.</p></CardHeader>
          <CardContent>
            {estado.copos.length ? <ul id="registros-admin" className="divide-y divide-border">
              {(listaCompleta ? estado.copos : estado.copos.slice(0, 10)).map((copo) => (
                <li key={copo.id} className="flex min-w-0 items-center gap-2 py-2 sm:gap-3">
                  <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-secondary text-muted-foreground">
                    {copo.foto ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={copo.foto} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                    ) : <ImageIcon className="size-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="wrap-anywhere text-sm font-medium">{copo.nome}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      <time dateTime={copo.criadoEm}>{hora(copo.criadoEm)}</time>
                      {" · ≈ "}{num(copo.volumeMl ?? estado.ajustes.copoMl)} ml
                    </p>
                  </div>
                  <Button size="touch" type="button" variant="ghost" aria-label={`Apagar copo de ${copo.nome}`} disabled={ocupado} className="size-11 px-0 text-error hover:text-error" onClick={(e) => abrirExclusao({ tipo: "copo", copo }, e.currentTarget)}><Trash2 className="size-5" aria-hidden="true" /></Button>
                </li>
              ))}
            </ul> : <Empty className="border-0 p-4 md:p-4"><EmptyHeader><EmptyDescription>Nenhum copo registrado ainda.</EmptyDescription></EmptyHeader></Empty>}
            {estado.copos.length > 10 && <Button variant="ghost" size="touch" aria-expanded={listaCompleta} aria-controls="registros-admin" className="mt-2 px-2" onClick={() => setListaCompleta(!listaCompleta)}>{listaCompleta ? "Ver menos registros" : `Ver os ${num(estado.copos.length)} registros`}</Button>}
          </CardContent>
        </Card>
        <Card className="border border-error/30 ring-0 lg:col-start-1 lg:row-start-2" role="region" aria-labelledby="excluir-dados">
          <CardHeader><h2 id="excluir-dados" className="text-lg font-semibold">Exclusão dos dados</h2></CardHeader>
          <CardContent className="space-y-3"><p className="text-muted-foreground">Remove os participantes, copos e selfies da festa de forma definitiva.</p><Button size="touch" type="button" variant="destructive" disabled={ocupado} onClick={(e) => abrirExclusao({ tipo: "todos" }, e.currentTarget)}>Apagar todos os dados</Button></CardContent>
        </Card>
      </div>

      <AlertDialog open={exclusao !== null} onOpenChange={(aberto) => { if (!aberto) setExclusao(null); }}>
        <AlertDialogContent finalFocus={gatilho} className="w-[calc(100%-2rem)] motion-reduce:animate-none">
          <AlertDialogHeader>
            <AlertDialogTitle>{exclusao?.tipo === "copo" ? "Apagar este copo?" : "Apagar todos os dados?"}</AlertDialogTitle>
            <AlertDialogDescription>{exclusao?.tipo === "copo" ? `O copo de ${exclusao.copo.nome}, registrado às ${hora(exclusao.copo.criadoEm)}, e sua selfie serão removidos.` : "Todos os participantes, copos e selfies da festa serão removidos de forma definitiva."}</AlertDialogDescription>
          </AlertDialogHeader>
          {exclusao?.tipo === "todos" && <Field className="gap-2"><FieldLabel htmlFor="confirmar-exclusao">Digite APAGAR TUDO para confirmar</FieldLabel><Input id="confirmar-exclusao" className="h-11 text-base md:text-base" autoComplete="off" value={confirmacao} onChange={(evento) => setConfirmacao(evento.target.value)} /></Field>}
          <AlertDialogFooter><AlertDialogCancel size="touch">Cancelar</AlertDialogCancel><AlertDialogAction size="touch" variant="destructive" disabled={exclusao?.tipo === "todos" && confirmacao !== "APAGAR TUDO"} onClick={excluir}>Apagar</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
