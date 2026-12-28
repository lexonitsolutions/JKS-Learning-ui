import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    // Lets the voice frame, and nothing else, use several processor cores.
    return [
      {
        source: "/voice/:file*",
        headers: [{ key: "Document-Isolation-Policy", value: "isolate-and-credentialless" }],
      },
    ];
  },
  async redirects() {
    // One word for one thing: the admin section is "Tutors".
    return [
      { source: "/admin/instructors", destination: "/admin/tutors", permanent: true },
    ];
  },
  serverExternalPackages: [
    "@abaplint/transpiler",
    "@abaplint/core",
    "@abaplint/database-sqlite",
    "sql.js",
  ],
  turbopack: {
    root: path.resolve(__dirname),
  },
  images: {
    dangerouslyAllowSVG: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.cloudinary.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.clerk.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.clerk.dev",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.railway.app",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.up.railway.app",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
