"use client";

import { Camera, Check, CircleAlert, Share2, UserRoundX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BarraInferior } from "@/components/BarraInferior";
import { Creditos } from "@/components/Creditos";
import { EditarPerfil } from "@/components/EditarPerfil";
import { LogoChoppBi } from "@/components/IconesChopp";
import { NavegacaoEvento } from "@/components/NavegacaoEvento";
import { desligarNotificacoes, PreferenciaNotificacoes } from "@/components/PreferenciaNotificacoes";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { esquecerToken, hora, lerResposta, lerToken, num, useToken } from "@/lib/cliente";
import type { Participante } from "@/lib/types";
import { cn } from "@/lib/utils";

type Eu = {
  participante: Participante;
  copos: number;
  litros: number;
  posicao: number | null;
  posicaoArea: number | null;
  totalAreas: number;
  ultimoCopo: string | null;
  fotos: string[];
};

export default function PerfilPage() {
  const router = useRouter();
  const token = useToken();
  const [eu, setEu] = useState<Eu | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [situacaoCodigo, setSituacaoCodigo] = useState("");
  const [perfilSalvo, setPerfilSalvo] = useState(false);

  const carregar = useCallback(async (signal?: AbortSignal) => {
    const t = lerToken();
    if (!t) {
      setEu(null);
      setCarregando(false);
      return;
    }
    setCarregando(true);
    setErro("");
    try {
      const resposta = await fetch("/api/eu", { headers: { "x-token": t }, cache: "no-store", signal });
      if (resposta.status === 404) {
        esquecerToken();
        router.replace("/?cadastro=invalido");
        return;
      }
      const dados = await lerResposta<Eu>(resposta);
      if (!signal?.aborted) setEu(dados);
    } catch (falha) {
      if (!signal?.aborted) setErro(falha instanceof TypeError ? "Não foi possível carregar seu perfil. Confira sua conexão." : (falha as Error).message);
    } finally {
      if (!signal?.aborted) setCarregando(false);
    }
  }, [router]);

  useEffect(() => {
    const controle = new AbortController();
    void Promise.resolve().then(() => {
      if (!controle.signal.aborted) return carregar(controle.signal);
    });
    return () => controle.abort();
  }, [carregar, token]);

  async function compartilhar() {
    let url: string;
    try {
      const resposta = await fetch("/api/evento");
      const { caminho } = await lerResposta<{ caminho: string }>(resposta);
      url = new URL(caminho, window.location.origin).href;
    } catch (erro) {
      setErro((erro as Error).message);
      return;
    }
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: "CHOPP BI",
          text: "Entre no CHOPP BI da confraternização!",
          url,
        });
        return;
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      setErro(`Copie o endereço: ${url}`);
    }
  }

  async function mostrarCodigo() {
    const t = lerToken();
    if (!t) return;
    try {
      const resposta = await fetch("/api/eu?recuperacao=1", { headers: { "x-token": t }, cache: "no-store" });
      const dados = await lerResposta<{ codigo: string }>(resposta);
      if (lerToken() === t) setCodigo(dados.codigo);
    } catch (erro) {
      setErro((erro as Error).message);
    }
  }

  async function copiarCodigo() {
    try {
      await navigator.clipboard.writeText(codigo);
      setSituacaoCodigo("Código copiado.");
    } catch {
      setSituacaoCodigo("Selecione o código para copiar.");
    }
  }

  function trocarParticipante() {
    setCodigo("");
    void (async () => {
      const atual = lerToken();
      if (atual) await desligarNotificacoes(atual).catch(() => {});
      esquecerToken();
      router.replace("/");
    })();
  }

  async function salvarPerfil(dados: FormData) {
    if (!token || lerToken() !== token) throw new Error("Entre novamente para editar seu perfil.");
    const resposta = await fetch("/api/eu", { method: "PATCH", headers: { "x-token": token }, body: dados });
    const atualizado = await lerResposta<Eu>(resposta);
    if (lerToken() === token) {
      setEu(atualizado);
      setPerfilSalvo(true);
    }
  }

  const avatar = eu?.participante.fotoPerfil ?? eu?.fotos.at(-1) ?? null;

  return (
    <main className="mx-auto w-full max-w-[760px] space-y-5 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pt-6 lg:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <LogoChoppBi className="size-10 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[clamp(1.25rem,4vw,1.65rem)] leading-tight font-bold tracking-tight">
              Meu perfil
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">Seus copos, posição e selfies salvas</p>
          </div>
        </div>
        <NavegacaoEvento atual="perfil" />
      </header>

      {token === undefined || (carregando && !eu) ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner aria-hidden="true" /> Carregando perfil…
        </p>
      ) : token === null ? (
        <Card className="border border-border ring-0">
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">Você ainda não entrou na festa</h2>
              <p className="text-sm text-muted-foreground">
                Informe seu nome e área para registrar copos, aparecer no ranking e guardar suas selfies.
              </p>
            </div>
            <Link href="/?destino=/perfil" className={buttonVariants({ size: "action" })}>
              Entrar na festa
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {erro && (
            <div className="space-y-2">
              <Alert variant="destructive" className="rounded-xl p-3">
                <CircleAlert aria-hidden="true" />
                <AlertDescription>{erro}</AlertDescription>
              </Alert>
              <Button type="button" size="touch" variant="secondary" onClick={() => void carregar()}>
                Tentar novamente
              </Button>
            </div>
          )}

          {eu && (
            <>
              <Card className="border border-border ring-0 [--card-spacing:--spacing(4)]">
                <CardHeader className="flex flex-row items-center gap-3.5">
                  <Avatar aria-hidden="true" className="size-14 shrink-0 border border-primary/30">
                    {avatar && <AvatarImage src={avatar} alt="" />}
                    <AvatarFallback className="bg-secondary text-base font-semibold text-foreground">
                      {eu.participante.nome
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase())
                        .join("") || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <h2 className="wrap-anywhere text-xl font-semibold tracking-tight">
                      {eu.participante.nome}
                    </h2>
                    <p className="wrap-anywhere text-sm text-muted-foreground">{eu.participante.area}</p>
                    {eu.ultimoCopo && (
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        Último copo às {hora(eu.ultimoCopo)}
                      </p>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-border bg-background/60 p-3">
                      <dt className="text-xs text-muted-foreground">Copos</dt>
                      <dd className="text-2xl font-semibold tabular-nums">{num(eu.copos)}</dd>
                    </div>
                    <div className="rounded-lg border border-border bg-background/60 p-3">
                      <dt className="text-xs text-muted-foreground">Litros</dt>
                      <dd className="text-2xl font-semibold tabular-nums">{num(eu.litros, 1)} L</dd>
                    </div>
                    <div className="rounded-lg border border-border bg-background/60 p-3">
                      <dt className="text-xs text-muted-foreground">Ranking geral</dt>
                      <dd className="text-2xl font-semibold tabular-nums">
                        {eu.posicao ? `${num(eu.posicao)}º` : "—"}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-border bg-background/60 p-3">
                      <dt className="text-xs text-muted-foreground">Sua área</dt>
                      <dd className="text-2xl font-semibold tabular-nums">
                        {eu.posicaoArea ? `${num(eu.posicaoArea)}º/${num(eu.totalAreas)}` : "—"}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap gap-2">
                    <EditarPerfil key={eu.participante.id} perfil={eu.participante} avatarAtual={avatar} salvar={salvarPerfil} />
                    <Button type="button" size="touch" variant="outline" onClick={() => void compartilhar()}>
                      {copiado ? (
                        <>
                          <Check className="size-4 text-success" aria-hidden="true" /> Link copiado!
                        </>
                      ) : (
                        <>
                          <Share2 className="size-4" aria-hidden="true" /> Compartilhar link da festa
                        </>
                      )}
                    </Button>
                    <Button type="button" size="touch" variant="outline" onClick={() => {
                      setSituacaoCodigo("");
                      if (codigo) setCodigo("");
                      else void mostrarCodigo();
                    }} aria-expanded={Boolean(codigo)}>
                      {codigo ? "Ocultar código" : "Código de recuperação"}
                    </Button>
                    <Link href="/copo" className={cn(buttonVariants({ size: "touch" }), "hidden lg:inline-flex")}>
                      <Camera className="size-4" aria-hidden="true" /> Registrar copo
                    </Link>
                  </div>
                  {perfilSalvo && <p role="status" className="text-sm text-success">Perfil atualizado.</p>}
                  {token && <PreferenciaNotificacoes key={token} token={token} />}
                  {codigo && (
                    <div className="space-y-2 text-sm text-muted-foreground">
                      <p>Em outro aparelho, toque em Recuperar perfil e informe este código, seu nome e sua equipe.</p>
                      <code className="block select-all break-all text-base font-medium text-foreground">{codigo}</code>
                      <Button type="button" size="touch" variant="outline" onClick={() => void copiarCodigo()}>Copiar código</Button>
                      <p role="status">{situacaoCodigo}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <section aria-labelledby="selfies" className="space-y-2">
                {eu.fotos.length > 0 ? (
                  <Carousel
                    opts={{ align: "start", breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } } }}
                    aria-label="Selfies registradas"
                    className="space-y-2"
                    aria-roledescription="carrossel"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 id="selfies" className="text-lg leading-6 font-semibold">
                        Suas selfies
                      </h2>
                      {eu.fotos.length > 1 && (
                        <div className="flex gap-1">
                          <CarouselPrevious variant="ghost" aria-label="Selfie anterior" className="static m-0 size-11" />
                          <CarouselNext variant="ghost" aria-label="Próxima selfie" className="static m-0 size-11" />
                        </div>
                      )}
                    </div>
                    <CarouselContent className="-ml-2">
                      {eu.fotos.map((foto, indice) => (
                        <CarouselItem key={foto} className="basis-28 pl-2" aria-roledescription="foto">
                          <Dialog>
                            <DialogTrigger
                              render={<button type="button" />}
                              aria-label={`Ampliar selfie ${indice + 1} de ${eu.fotos.length}`}
                              className="block w-full rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                            >
                              <AspectRatio ratio={3 / 4} className="overflow-hidden rounded-md bg-card">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={foto} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                              </AspectRatio>
                            </DialogTrigger>
                            <DialogContent
                              className="rounded-xl p-3 pt-12 data-open:duration-180 data-closed:duration-120 ease-out motion-reduce:animate-none"
                              closeLabel="Fechar selfie"
                            >
                              <DialogTitle className="sr-only">
                                Selfie {indice + 1} de {eu.fotos.length}
                              </DialogTitle>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={foto} alt={`Sua selfie ${indice + 1}`} className="max-h-[72dvh] w-full rounded-md object-contain" />
                            </DialogContent>
                          </Dialog>
                        </CarouselItem>
                      ))}
                    </CarouselContent>
                  </Carousel>
                ) : (
                  <Card className="border border-border ring-0 [--card-spacing:--spacing(4)]">
                    <CardContent className="space-y-1">
                      <h2 id="selfies" className="text-base font-semibold">
                        Suas selfies
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Suas fotos aparecem aqui assim que você registrar o primeiro copo.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </section>

              <div className="border-t border-border pt-3">
                <AlertDialog>
                  <AlertDialogTrigger
                    render={
                      <Button variant="ghost" size="touch" className="-ml-2 px-2 text-muted-foreground" />
                    }
                  >
                    <UserRoundX className="size-4" aria-hidden="true" /> Trocar participante
                  </AlertDialogTrigger>
                  <AlertDialogContent className="w-[calc(100%-2rem)] rounded-xl motion-reduce:animate-none">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Trocar participante?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Seus copos continuam registrados. Para registrar novos copos neste dispositivo, entre com outro nome ou retome sua conta depois.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel size="touch">Cancelar</AlertDialogCancel>
                      <AlertDialogAction size="touch" onClick={trocarParticipante}>
                        Trocar participante
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </>
          )}
        </>
      )}

      <footer className="border-t border-border pt-3">
        <Creditos />
      </footer>
      <BarraInferior atual="perfil" />
    </main>
  );
}
