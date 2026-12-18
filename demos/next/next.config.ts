import type { NextConfig } from "next";

// npm run build sets PLAYGROUND_BASE_PATH to export the demo as static files under that
// subpath of dist/site. Without it (npm run dev) the demo is served at / as before.
const basePath = process.env.PLAYGROUND_BASE_PATH;

const nextConfig: NextConfig = {
  /* config options here */
  // A static export does not support Cache Components (Next.js stops with "PPR cannot be
  // enabled in export mode"), so the site build turns them off; dev keeps them on.
  cacheComponents: !basePath,
  partialPrefetching: !basePath,
  ...(basePath && { output: "export", basePath, trailingSlash: true }),
};

export default nextConfig;
