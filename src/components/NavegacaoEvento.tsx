import { BarChart3, Flame, Images, User } from "lucide-react";
import Link from "next/link";

const itemClasse =
  "nav-evento-item inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-primary/15 aria-[current=page]:text-foreground aria-[current=page]:ring-1 aria-[current=page]:ring-inset aria-[current=page]:ring-primary/30 aria-[current=page]:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] [&_svg]:size-4 [&_svg]:shrink-0 aria-[current=page]:[&_svg]:text-primary";

export function NavegacaoEvento({ atual }: { atual?: "painel" | "feed" | "linha" | "perfil" }) {
  return (
    <nav
      aria-label="Navegação do evento"
      className="hidden items-center gap-0.5 rounded-full border border-white/[0.08] bg-card/90 p-1 lg:inline-flex"
    >
      <Link href="/dashboard" aria-current={atual === "painel" ? "page" : undefined} className={itemClasse}>
        <BarChart3 aria-hidden="true" /> Painel
      </Link>
      <Link href="/feed" aria-current={atual === "feed" ? "page" : undefined} className={itemClasse}>
        <Flame aria-hidden="true" /> Feed
      </Link>
      <Link href="/linha-do-tempo" aria-current={atual === "linha" ? "page" : undefined} className={itemClasse}>
        <Images aria-hidden="true" /> Evolução
      </Link>
      <Link href="/perfil" aria-current={atual === "perfil" ? "page" : undefined} className={itemClasse}>
        <User aria-hidden="true" /> Perfil
      </Link>
    </nav>
  );
}
