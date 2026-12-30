import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@vercel/sandbox", "pg"],
};

export default config;
