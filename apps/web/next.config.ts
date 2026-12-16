import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Required for Docker/ECS deployment — bundles only the files needed by the server
  output: "standalone",
};

export default nextConfig;
