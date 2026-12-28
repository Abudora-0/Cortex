import type { NextConfig } from "next";

// For laptops short on RAM: LOW_MEMORY=1 uses fewer build workers and leaves
// type checking to `npm run typecheck`.
const lowMemory = process.env.LOW_MEMORY === "1";

const nextConfig: NextConfig = {
  ...(lowMemory && {
    typescript: { ignoreBuildErrors: true },
    // Turbopack's memory target is a soft limit; scripts/dev.mjs is the hard one.
    experimental: { cpus: 2, turbopackMemoryLimit: 1024 * 1024 * 1024 },
  }),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "drive.google.com" },
    ],
  },
};

export default nextConfig;
