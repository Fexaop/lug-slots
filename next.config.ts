import type { NextConfig } from "next";
import path from "path";

/** Static export for GitHub Pages / any static host (booking.lugvitc.tech). */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
