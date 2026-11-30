import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite compilar/probar en otra carpeta sin pisar un servidor que ya esté corriendo.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["@react-pdf/renderer", "qrcode", "xlsx"],
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
  },
};

export default nextConfig;
