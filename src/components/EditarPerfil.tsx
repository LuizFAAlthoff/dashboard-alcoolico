"use client";

import { ImagePlus, Pencil, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { comprimirFoto } from "@/lib/cliente";
import type { Participante } from "@/lib/types";

export function EditarPerfil({
  perfil,
  avatarAtual,
  salvar,
}: {
  perfil: Participante;
  avatarAtual: string | null;
  salvar: (dados: FormData) => Promise<void>;
}) {
  const entradaFoto = useRef<HTMLInputElement>(null);
  const [aberto, setAberto] = useState(false);
  const [foto, setFoto] = useState<{ blob: Blob; previa: string } | null>(null);
  const [removerFoto, setRemoverFoto] = useState(false);
  const [estado, setEstado] = useState<"pronto" | "processando" | "salvando">("pronto");
  const [erro, setErro] = useState("");
  const ocupado = estado !== "pronto";
  const previa = foto?.previa ?? (removerFoto ? null : avatarAtual);

  useEffect(() => {
    if (foto) return () => URL.revokeObjectURL(foto.previa);
  }, [foto]);

  function mudarAbertura(abrir: boolean) {
    if (ocupado) return;
    setErro("");
    setFoto(null);
    setRemoverFoto(false);
    setAberto(abrir);
  }

  async function escolherFoto(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.currentTarget.files?.[0];
    evento.currentTarget.value = "";
    if (!arquivo || ocupado) return;
    setEstado("processando");
    setErro("");
    try {
      const { blob } = await comprimirFoto(arquivo, 480);
      setFoto({ blob, previa: URL.createObjectURL(blob) });
      setRemoverFoto(false);
    } catch {
      setErro("Não foi possível abrir a foto. Escolha outra imagem.");
    } finally {
      setEstado("pronto");
    }
  }

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const dados = new FormData(evento.currentTarget);
    if (foto) dados.set("foto", foto.blob, "perfil.jpg");
    else if (removerFoto) dados.set("removerFoto", "1");
    setEstado("salvando");
    setErro("");
    try {
      await salvar(dados);
      setFoto(null);
      setAberto(false);
    } catch (falha) {
      setErro(falha instanceof TypeError ? "Confira a conexão e tente salvar novamente." : (falha as Error).message);
    } finally {
      setEstado("pronto");
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={mudarAbertura}>
      <DialogTrigger render={<Button type="button" size="touch" variant="outline" />}>
        <Pencil className="size-4" aria-hidden="true" /> Editar perfil
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md" closeLabel="Fechar edição" showCloseButton={!ocupado}>
        <DialogTitle>Editar perfil</DialogTitle>
        <DialogDescription>Seu nome, equipe e foto aparecem no painel e no feed.</DialogDescription>
        <form onSubmit={enviar} className="space-y-4" aria-busy={ocupado}>
          <div className="flex items-center gap-3">
            <Avatar aria-hidden="true" className="size-14 shrink-0 border border-primary/30">
              {previa && <AvatarImage src={previa} alt="" />}
              <AvatarFallback><UserRound className="size-5" /></AvatarFallback>
            </Avatar>
            <div className="flex flex-wrap gap-1">
              <input ref={entradaFoto} type="file" accept="image/*" hidden onChange={escolherFoto} />
              <Button type="button" size="touch" variant="outline" disabled={ocupado} onClick={() => entradaFoto.current?.click()}>
                {estado === "processando" ? <Spinner aria-hidden="true" /> : <ImagePlus className="size-4" aria-hidden="true" />}
                {estado === "processando" ? "Preparando foto…" : "Escolher foto"}
              </Button>
              {(foto || (perfil.fotoPerfil && !removerFoto)) && (
                <Button type="button" size="touch" variant="ghost" disabled={ocupado} onClick={() => {
                  if (!foto) setRemoverFoto(true);
                  setFoto(null);
                }}>
                  {foto ? "Descartar seleção" : "Remover foto"}
                </Button>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="perfil-nome">Nome</Label>
            <Input id="perfil-nome" name="nome" defaultValue={perfil.nome} minLength={2} maxLength={40} required disabled={ocupado} className="h-11 text-base md:text-base" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="perfil-equipe">Equipe ou área</Label>
            <Input id="perfil-equipe" name="area" defaultValue={perfil.area} minLength={2} maxLength={40} required disabled={ocupado} aria-describedby="perfil-equipe-ajuda" className="h-11 text-base md:text-base" />
            <p id="perfil-equipe-ajuda" className="text-xs text-muted-foreground">Seus copos contam para a equipe selecionada.</p>
          </div>
          {erro && <Alert variant="destructive"><AlertDescription>{erro}</AlertDescription></Alert>}
          <Button type="submit" size="action" disabled={ocupado} className="w-full">
            {estado === "salvando" ? <><Spinner aria-hidden="true" /> Salvando…</> : "Salvar alterações"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
