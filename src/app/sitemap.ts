import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/company";

export default function sitemap(): MetadataRoute.Sitemap {
  const customize = [
    "channel-letters",
    "halo-lit",
    "monument",
    "pylon",
    "blade",
    "cabinet",
    "dimensional",
    "window-graphics",
    "wayfinding",
  ].map((t) => `/customize/${t}`);

  const paths = [
    "/",
    "/iq",
    "/get-quote",
    ...customize,
    "/pricing",
    "/how-it-works",
    "/signup",
    "/login",
    "/terms",
    "/privacy",
    "/refunds",
    "/contact",
  ];

  const now = new Date();
  return paths.map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency:
      path === "/" || path === "/iq" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/iq" ? 0.9 : 0.6,
  }));
}
