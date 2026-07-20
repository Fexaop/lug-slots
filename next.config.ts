import type { NextConfig } from "next";
import path from "path";

/**
 * Static export for GitHub Pages.
 * Optional base path for project pages: NEXT_PUBLIC_BASE_PATH=/repo-name
 */
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  ...(basePath
    ? {
        basePath,
        assetPrefix: `${basePath}/`,
      }
    : {}),
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
