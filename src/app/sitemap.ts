import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/company";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/commercial",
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
    changeFrequency: path === "/" || path === "/commercial" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/commercial" ? 0.9 : 0.6,
  }));
}
