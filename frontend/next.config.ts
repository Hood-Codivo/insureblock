import type { NextConfig } from "next";
import path from "node:path";

const distDir = process.env.NEXT_DIST_DIR?.trim() || path.join("..", ".next-frontend-out");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  distDir,
  turbopack: {
    // Allow Turbopack to resolve hoisted workspace dependencies.
    root: path.resolve(process.cwd(), ".."),
  },
};

export default nextConfig;
