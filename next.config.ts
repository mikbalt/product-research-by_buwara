import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // npm run ui:check builds against a fake Supabase; keep that build away from the real one.
  distDir: process.env.UI_CHECK ? ".next-ui-check" : ".next",
};

export default nextConfig;
