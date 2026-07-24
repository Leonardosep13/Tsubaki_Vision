import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/",
        destination: "/login",
        permanent: false,
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: "/login",
        destination: "/pages/login",
      },
      {
        source: "/register",
        destination: "/pages/register",
      },
    ];
  },
};

export default nextConfig;
