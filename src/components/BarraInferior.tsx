"use client";

import { BarChart3, Beer, Flame, Images, User } from "lucide-react";
import Link from "next/link";
import type { ComponentType } from "react";
import { useToken } from "@/lib/cliente";
import { cn } from "@/lib/utils";

export type AbaInferior = "painel" | "feed" | "copo" | "linha" | "perfil";

type IconeAba = ComponentType<{
  className?: string;
  strokeWidth?: number;
  "aria-hidden"?: boolean;
}>;

function Aba({
  href,
  ativa,
  rotulo,
  ariaLabel,
  Icone,
}: {
  href: string;
  ativa: boolean;
  rotulo: string;
  ariaLabel?: string;
  Icone: IconeAba;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      aria-current={ativa ? "page" : undefined}
      className="barra-inferior__aba group relative flex min-h-12 min-w-0 flex-col items-center justify-end gap-1 rounded-xl px-1 py-1 text-[11px] leading-tight touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span
        aria-hidden="true"
        className={cn(
          "barra-inferior__pill inline-flex h-8 w-14 max-w-full items-center justify-center rounded-full",
          !ativa && "text-muted-foreground group-hover:text-foreground",
        )}
      >
        <Icone
          className="size-5 shrink-0"
          strokeWidth={ativa ? 2.3 : 1.75}
          aria-hidden={true}
        />
      </span>
      <span
        className={cn(
          "max-w-full truncate transition-colors",
          ativa
            ? "font-semibold text-foreground"
            : "font-medium text-muted-foreground group-hover:text-foreground",
        )}
      >
        {rotulo}
      </span>
    </Link>
  );
}

export function BarraInferior({ atual }: { atual: AbaInferior }) {
  const token = useToken();
  const destinoRegistrar = token === null ? "/?destino=/copo" : "/copo";

  return (
    <nav
      aria-label="Navegação do aplicativo"
      className="barra-inferior fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#0c0f16]/92 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-xl lg:hidden print:hidden"
    >
      <div className="mx-auto grid max-w-[540px] grid-cols-5 items-end gap-0.5 pt-1.5">
        <Aba
          href="/dashboard"
          ativa={atual === "painel"}
          rotulo="Painel"
          Icone={BarChart3}
        />
        <Aba
          href="/feed"
          ativa={atual === "feed"}
          rotulo="Feed"
          Icone={Flame}
        />

        <Link
          href={destinoRegistrar}
          aria-label="Registrar copo"
          aria-current={atual === "copo" ? "page" : undefined}
          className="barra-inferior__hero-link -mt-5 flex min-h-12 min-w-0 flex-col items-center justify-end gap-1 rounded-xl px-1 py-1 text-[11px] leading-tight touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span aria-hidden="true" className="barra-inferior__fab">
            <Beer className="size-[22px] shrink-0" strokeWidth={2.25} />
          </span>
          <span
            className={cn(
              "max-w-full truncate font-semibold",
              atual === "copo" ? "text-primary" : "text-foreground",
            )}
          >
            Registrar
          </span>
        </Link>

        <Aba
          href="/linha-do-tempo"
          ativa={atual === "linha"}
          rotulo="Evolução"
          ariaLabel="Evolução facial"
          Icone={Images}
        />
        <Aba
          href="/perfil"
          ativa={atual === "perfil"}
          rotulo="Perfil"
          ariaLabel="Meu perfil"
          Icone={User}
        />
      </div>
    </nav>
  );
}
