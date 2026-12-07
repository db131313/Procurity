import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfkit AFM fonts must resolve from node_modules on Netlify/serverless
  serverExternalPackages: ["bcryptjs", "pdfkit"],
  // Allow phone/browser previews via localtunnel / Cloudflare quick tunnels
  allowedDevOrigins: ["*.loca.lt", "*.trycloudflare.com", "*.ngrok-free.app"],
  async redirects() {
    return [
      { source: "/demo", destination: "/iq", permanent: false },
      { source: "/demo/:path*", destination: "/iq", permanent: false },
      { source: "/commercial", destination: "/", permanent: true },
      {
        source: "/commercial/quote",
        destination: "/get-quote",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=0, must-revalidate, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        source: "/iq",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=0, must-revalidate, s-maxage=60, stale-while-revalidate=300",
          },
        ],
      },
      {
        source: "/home/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/commercial/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/brand/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
