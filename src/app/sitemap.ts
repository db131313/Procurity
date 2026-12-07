import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/company";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/iq",
    "/get-quote",
    "/pricing",
    "/how-it-works",
    "/signup",
    "/login",
    "/terms",
    "/privacy",
    "/refunds",
    "/contact",
  ] as const;

  const now = new Date();
  return paths.map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency:
      path === "/" || path === "/iq" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/iq" ? 0.9 : 0.6,
  }));
}
