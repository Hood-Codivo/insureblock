import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  distDir: ".shieldfi-prod",
  typedRoutes: true,
  turbopack: {
    // Allow Turbopack to resolve hoisted workspace dependencies.
    root: path.resolve(process.cwd(), "..")
  }
};

export default nextConfig;
