import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getProject } from "@/lib/db/store";
import {
  bearingDegrees,
  clampHeading,
  fetchStreetViewMeta,
  formatStreetViewDate,
  googleStreetViewReportUrl,
  isStreetViewConfigured,
  mapillaryAppUrl,
} from "@/lib/geo/street-view";
import { readTeaserViewIds } from "@/lib/teaser/view-cookie";
import { clientIp, rateLimitOk } from "@/lib/teaser/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Street imagery metadata + proxied image URL for project overlays.
 * Prefer Google Street View; fall back to Mapillary.
 *
 * Auth:
 * - Logged-in users: any lat/lng
 * - Anonymous: only with ?projectId= that is in the signed teaser cookie
 *   (one of their 3 free views). Never by arbitrary lat/lng alone.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  const url = new URL(request.url);
  const projectId = (url.searchParams.get("projectId") || "").trim();

  let lat = Number(url.searchParams.get("lat"));
  let lng = Number(url.searchParams.get("lng"));
  let address: string | null = null;
  let town: string | null = null;
  let cityCode: string | null = null;
  let sourceDataset: string | null = null;

  const NJ_CITIES = new Set([
    "bergen",
    "hudson",
    "essex_nj",
    "passaic",
    "union_nj",
    "middlesex_nj",
    "morris",
    "monmouth",
    "somerset",
  ]);

  async function loadProjectHints(id: string) {
    const project = await getProject(id);
    if (!project) return null;
    address = project.address;
    town = project.borough;
    cityCode = project.city;
    sourceDataset = project.sourceDataset;
    return project;
  }

  if (!user) {
    if (!projectId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const viewed = await readTeaserViewIds();
    if (!viewed.includes(projectId)) {
      return NextResponse.json(
        { error: "Project not unlocked", code: "not_unlocked" },
        { status: 403 },
      );
    }
    const ip = clientIp(request);
    if (!rateLimitOk(`sv:meta:ip:${ip}`, 60, 60_000)) {
      return NextResponse.json({ error: "Rate limited" }, { status: 429 });
    }
    if (!rateLimitOk(`sv:meta:cookie:${viewed.join(",")}`, 90, 60_000)) {
      return NextResponse.json({ error: "Rate limited" }, { status: 429 });
    }
    const project = await loadProjectHints(projectId);
    if (!project) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    lat = project.latitude;
    lng = project.longitude;
  } else if (projectId) {
    await loadProjectHints(projectId);
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "lat/lng required" }, { status: 400 });
  }

  if (!isStreetViewConfigured()) {
    return NextResponse.json({
      ok: true,
      configured: false,
      available: false,
      date: null,
      dateLabel: null,
      imagePath: null,
      reportProblemUrl: null,
      attribution: null,
      provider: null,
      status: "NO_KEY",
      panoLat: null,
      panoLng: null,
      distanceM: null,
    });
  }

  const useFrontageRetry =
    Boolean(cityCode && NJ_CITIES.has(cityCode)) ||
    sourceDataset === "nj-dca-w9se-dmra";

  const meta = await fetchStreetViewMeta(lat, lng, {
    useFrontageRetry,
    address,
    town,
    state: "NJ",
  });
  if (!meta.available) {
    return NextResponse.json({
      ok: true,
      configured: true,
      available: false,
      date: null,
      dateLabel: null,
      imagePath: null,
      reportProblemUrl: null,
      attribution: null,
      provider: meta.provider ?? null,
      status: meta.status,
      panoId: meta.panoId ?? null,
      panoLat: meta.panoLat ?? null,
      panoLng: meta.panoLng ?? null,
      distanceM: meta.distanceM ?? null,
      lat,
      lng,
    });
  }

  const v = projectId
    ? projectId
    : `${lat.toFixed(5)},${lng.toFixed(5)}`;

  if (meta.provider === "google") {
    let heading: number | null = null;
    if (
      meta.panoLat != null &&
      meta.panoLng != null &&
      Number.isFinite(meta.panoLat) &&
      Number.isFinite(meta.panoLng)
    ) {
      heading = clampHeading(
        bearingDegrees(
          { lat: meta.panoLat, lng: meta.panoLng },
          { lat, lng },
        ),
      );
    }

    const qs = new URLSearchParams({
      provider: "google",
      lat: String(lat),
      lng: String(lng),
      v,
    });
    if (meta.panoId) qs.set("pano", meta.panoId);
    if (heading != null) qs.set("heading", String(heading));
    if (projectId) qs.set("projectId", projectId);

    const imagePath = `/api/streetview/image?${qs.toString()}`;

    if (process.env.NODE_ENV !== "production") {
      console.info("[streetview]", {
        projectId: projectId || null,
        lat,
        lng,
        panoId: meta.panoId ?? null,
        panoLat: meta.panoLat ?? null,
        panoLng: meta.panoLng ?? null,
        distanceM: meta.distanceM ?? null,
        heading,
        imagePath,
      });
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      available: true,
      date: meta.date,
      dateLabel: formatStreetViewDate(meta.date),
      imagePath,
      reportProblemUrl: googleStreetViewReportUrl(lat, lng),
      attribution: "Google",
      provider: "google",
      status: meta.status,
      heading,
      panoId: meta.panoId ?? null,
      panoLat: meta.panoLat ?? null,
      panoLng: meta.panoLng ?? null,
      distanceM: meta.distanceM ?? null,
      lat,
      lng,
      v,
    });
  }

  if (!meta.imageId) {
    return NextResponse.json({
      ok: true,
      configured: true,
      available: false,
      date: null,
      dateLabel: null,
      imagePath: null,
      reportProblemUrl: null,
      attribution: null,
      provider: "mapillary",
      status: meta.status || "NO_IMAGERY",
      panoLat: null,
      panoLng: null,
      distanceM: meta.distanceM ?? null,
    });
  }

  const qs = new URLSearchParams({
    provider: "mapillary",
    id: meta.imageId,
    v,
  });
  if (projectId) qs.set("projectId", projectId);
  const imagePath = `/api/streetview/image?${qs.toString()}`;

  if (process.env.NODE_ENV !== "production") {
    console.info("[streetview]", {
      projectId: projectId || null,
      lat,
      lng,
      panoId: null,
      heading: null,
      distanceM: meta.distanceM ?? null,
      imagePath,
    });
  }

  return NextResponse.json({
    ok: true,
    configured: true,
    available: true,
    date: meta.date,
    dateLabel: formatStreetViewDate(meta.date),
    imagePath,
    imageId: meta.imageId,
    reportProblemUrl: mapillaryAppUrl(meta.imageId),
    attribution: "Mapillary",
    provider: "mapillary",
    status: meta.status,
    heading: null,
    panoId: null,
    panoLat: null,
    panoLng: null,
    distanceM: meta.distanceM ?? null,
    lat,
    lng,
    v,
  });
}
