import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Menos peso en el navegador: solo se incluyen los íconos/funciones usados.
  experimental: {
    optimizePackageImports: ["lucide-react", "zod", "react-hook-form"],
    serverActions: {
      allowedOrigins: [
        "localhost:3000",
        "*.app.github.dev",
      ],
    },
  },
  compress: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [
      {
        // Imágenes estáticas de /public: cache largo en el navegador.
        source: "/categorias/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
};

export default nextConfig;
