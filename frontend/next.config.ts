import type { NextConfig } from "next";

// En desarrollo (sin Caddy) el navegador llama a /api en el mismo origen que Next;
// este rewrite lo reenvía al backend. En producción Caddy enruta /api/* antes de llegar aquí.
const devBackendUrl = process.env.DEV_BACKEND_URL ?? "http://localhost:5217";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["192.168.100.241"],
  async rewrites() {
    if (process.env.NODE_ENV === "production") {
      return [];
    }
    return [{ source: "/api/:path*", destination: `${devBackendUrl}/api/:path*` }];
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/auth",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
