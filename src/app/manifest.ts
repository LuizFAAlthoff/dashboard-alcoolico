import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CHOPP BI",
    short_name: "CHOPP BI",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#0b0d12",
    background_color: "#0b0d12",
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-app-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
