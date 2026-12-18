import { cn } from "@/lib/utils";

function IconeSticker({
  src,
  className = "size-8",
}: {
  src: string;
  className?: string;
}) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={128}
      height={128}
      decoding="async"
      className={cn(
        "object-contain drop-shadow-[0_3px_10px_rgba(245,184,46,0.22)]",
        className,
      )}
    />
  );
}

export function LogoChoppBi({
  className = "size-10",
  monocromatico = false,
}: {
  className?: string;
  monocromatico?: boolean;
}) {
  if (monocromatico) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M17 16c-3 0-5-2.2-5-4.8C12 8.4 14.4 6.2 17.4 6.5c1.3-2.5 4.2-4 7.3-3.6 2.1.2 3.9 1.3 5 2.9 1.5-.9 3.4-1.2 5.2-.6 2.7.9 4.5 3.4 4.3 6.2 2.4.7 4 2.9 3.8 5.4"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15 21h27v29a6 6 0 0 1-6 6H21a6 6 0 0 1-6-6V21Z"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M42 26h6a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5h-6"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M15 21c3.5 2.4 6.5-.8 9.5 1.4 3 2.2 5.5-1.2 8.5 1 2.8 2 6 .5 9-2.4"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect x="20" y="42" width="4" height="8" rx="1" fill="currentColor" />
        <rect x="26.5" y="37" width="4" height="13" rx="1" fill="currentColor" />
        <rect x="33" y="31" width="4" height="19" rx="1" fill="currentColor" />
        <path
          d="M19 36l6.5-5.5 4 2.5 7-7.5m0 0h-4.5m4.5 0v4.5"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/logo-chopp-bi.png"
      alt=""
      aria-hidden="true"
      width={256}
      height={256}
      decoding="async"
      fetchPriority="high"
      className={`object-contain ${className}`}
    />
  );
}

export function IconeCopos({ className = "size-8" }: { className?: string }) {
  return <IconeSticker src="/icones/copos-registrados.png" className={className} />;
}

export function IconeLitros({ className = "size-8" }: { className?: string }) {
  return <IconeSticker src="/icones/litros-consumidos.png" className={className} />;
}

export function IconeRitmo({ className = "size-8" }: { className?: string }) {
  return <IconeSticker src="/icones/ritmo-atual.png" className={className} />;
}

export function IconeMedia({ className = "size-8" }: { className?: string }) {
  return <IconeSticker src="/icones/media-bebedor.png" className={className} />;
}

export function IconeParticipantes({ className = "size-8" }: { className?: string }) {
  return <IconeSticker src="/icones/participantes.png" className={className} />;
}

export function IconeEstoque({ className = "size-8" }: { className?: string }) {
  return <IconeSticker src="/icones/previsao-estoque.png" className={className} />;
}

export function IconeUltimaRodada({ className = "size-8" }: { className?: string }) {
  return <IconeSticker src="/icones/reacao-sino.png" className={className} />;
}

export function IconeLider({ className = "size-9" }: { className?: string }) {
  return <IconeSticker src="/icones/reacao-coroa.png" className={className} />;
}

export function IconeAreaSedenta({ className = "size-9" }: { className?: string }) {
  return <IconeSticker src="/icones/area-sedenta.png" className={className} />;
}

export function IconeEmbalado({ className = "size-9" }: { className?: string }) {
  return <IconeSticker src="/icones/mais-embalado.png" className={className} />;
}

export function IconeTorneira({ className = "size-11" }: { className?: string }) {
  return <IconeSticker src="/icones/copos-registrados.png" className={className} />;
}

export function MedalhaPosicao({ posicao }: { posicao: number }) {
  const cores: Record<number, { aro: string; fundo: string; fita: string; texto: string; brilho: string }> = {
    1: { aro: "#fef3c7", fundo: "#f5b82e", fita: "#92400e", texto: "#0b0d12", brilho: "drop-shadow(0 2px 6px rgba(245,184,46,0.45))" },
    2: { aro: "#f8fafc", fundo: "#cbd5e1", fita: "#475569", texto: "#0b0d12", brilho: "drop-shadow(0 2px 5px rgba(203,213,225,0.28))" },
    3: { aro: "#fed7aa", fundo: "#d97746", fita: "#7c2d12", texto: "#0b0d12", brilho: "drop-shadow(0 2px 5px rgba(217,119,70,0.35))" },
  };
  const estilo = cores[posicao];
  if (!estilo) {
    return (
      <span className="text-center text-xs text-muted-foreground tabular-nums">
        {posicao}
      </span>
    );
  }
  return (
    <svg
      viewBox="0 0 28 32"
      fill="none"
      aria-hidden="true"
      style={{ filter: estilo.brilho }}
      className="mx-auto size-6 shrink-0"
    >
      <path d="M8.5 2h4.2l2 8h-4.2L8.5 2Zm11 0h-4.2l-2 8h4.2l2-8Z" fill={estilo.fita} stroke="#0b0d12" strokeWidth="0.9" strokeLinejoin="round" />
      <circle cx="14" cy="19" r="9.5" fill={estilo.fundo} stroke={estilo.aro} strokeWidth="2.1" />
      <circle cx="14" cy="19" r="6.8" stroke={estilo.fita} strokeOpacity="0.35" strokeWidth="1" />
      <text
        x="14"
        y="22.5"
        textAnchor="middle"
        fill={estilo.texto}
        fontSize="11"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
      >
        {posicao}
      </text>
    </svg>
  );
}
