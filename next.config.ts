import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Endereços antigos: redirecionam para a página inicial.
  async redirects() {
    return [
      { source: "/entrar", destination: "/", permanent: false },
      { source: "/qr", destination: "/", permanent: false },
      // Feed desativado após a festa: quem abrir o endereço antigo vai para o vídeo.
      ...(process.env.NEXT_PUBLIC_FEED_ATIVO === "1" ? [] : [{ source: "/feed", destination: "/video", permanent: false }]),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
