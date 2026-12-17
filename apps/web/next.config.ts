import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Logika Cek Mata (TypeScript mentah) dari model/packages/models — lihat model/00-BACA-DULU.md
  transpilePackages: ["@narik-waras/models"],
};

export default nextConfig;
