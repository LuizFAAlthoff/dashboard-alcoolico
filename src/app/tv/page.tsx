import { redirect } from "next/navigation";

/** Atalho para a TV do local: abre o painel direto no modo telão (Painel, QR Code e fotos em rotação). */
export default function Tv() {
  redirect("/dashboard?telao=1");
}
