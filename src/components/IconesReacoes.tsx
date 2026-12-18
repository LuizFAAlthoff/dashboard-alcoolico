import type { TipoReacao } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONES_REACAO: Record<TipoReacao, string> = {
  saude: "/icones/reacao-saude.png",
  gelada: "/icones/reacao-gelada.png",
  fogo: "/icones/reacao-fogo.png",
  coroa: "/icones/reacao-coroa.png",
  risada: "/icones/reacao-risada.png",
  sino: "/icones/reacao-sino.png",
};

export function IconeReacao({
  tipo,
  className = "size-5",
}: {
  tipo: TipoReacao;
  className?: string;
}) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={ICONES_REACAO[tipo]}
      alt=""
      aria-hidden="true"
      width={128}
      height={128}
      decoding="async"
      className={cn("object-contain", className)}
    />
  );
}
