import type { Metadata } from "next";
import { ApresentacaoRetrospectiva } from "@/app/retrospectiva/ApresentacaoRetrospectiva";

export const metadata: Metadata = {
  title: "Prévia da retrospectiva · CHOPP BI",
  robots: { index: false, follow: false },
};

export default function PreviaRetrospectivaPage() {
  return <ApresentacaoRetrospectiva previa />;
}
