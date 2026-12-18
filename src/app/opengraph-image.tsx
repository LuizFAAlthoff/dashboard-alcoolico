import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { HORARIO_FESTA } from "@/lib/config";

const dataFesta = new Intl.DateTimeFormat("pt-BR", {
  timeZone: HORARIO_FESTA.fuso,
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
}).format(new Date(HORARIO_FESTA.inicio));
const formatarHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: HORARIO_FESTA.fuso,
  hour: "2-digit",
  minute: "2-digit",
});
const horaFesta = (iso: string) => formatarHora.format(new Date(iso)).replace(/:00$/, "h").replace(":", "h");
const horario = `${dataFesta[0].toUpperCase()}${dataFesta.slice(1)} · ${horaFesta(HORARIO_FESTA.inicio)} às ${horaFesta(HORARIO_FESTA.fim)}`;

export const alt = `CHOPP BI. ${horario}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logoBuffer = await readFile(join(process.cwd(), "public", "logo-chopp-bi.png"));
  const logoDataUri = `data:image/png;base64,${logoBuffer.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 48,
          backgroundColor: "#0b0d12",
          backgroundImage: "radial-gradient(ellipse at 22% 50%, #211b14 0%, #0b0d12 68%)",
          color: "#e8eaf0",
          padding: 56,
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 320,
            height: 320,
            flexShrink: 0,
            borderRadius: 56,
            backgroundColor: "#141821",
            border: "3px solid #2f3747",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoDataUri}
            width={286}
            height={286}
            alt=""
            style={{ objectFit: "contain" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 124,
              fontWeight: 800,
              letterSpacing: -4,
              lineHeight: 1,
              color: "#ffffff",
            }}
          >
            CHOPP BI
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 42,
              lineHeight: 1.2,
              fontWeight: 700,
              color: "#f5b82e",
            }}
          >
            {horario}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
