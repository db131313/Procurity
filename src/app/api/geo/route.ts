import { NextResponse } from "next/server";
import { resolveHomeCityId } from "@/lib/cities/nearest";
import { CITY_COOKIE, getPickerCity } from "@/lib/cities/picker";

export const runtime = "edge";

/**
 * Tiny edge geo resolver for the static homepage.
 * Cached 5 minutes per country/region (CDN / browser).
 */
export async function GET(request: Request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookieCity = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${CITY_COOKIE}=`))
    ?.slice(CITY_COOKIE.length + 1);

  const cityId = resolveHomeCityId({
    headers: request.headers,
    cookieCityId: getPickerCity(cookieCity)?.id,
    queryCityId: null,
  });

  const country =
    request.headers.get("x-nf-country-code") ||
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    "ZZ";
  const region =
    request.headers.get("x-nf-region-code") ||
    request.headers.get("x-vercel-ip-country-region") ||
    request.headers.get("cf-region-code") ||
    "na";

  const res = NextResponse.json({ cityId, country, region });
  res.headers.set(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=86400",
  );
  res.headers.set("Vary", "Cookie, CF-IPCountry, X-Nf-Country-Code");
  return res;
}
