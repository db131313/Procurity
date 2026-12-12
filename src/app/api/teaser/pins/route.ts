import { NextResponse } from "next/server";
import { TEASER_PIN_LIMIT } from "@/lib/cities/picker";
import { resolvePickerCities } from "@/lib/cities/live-served";
import { isValidTeaserCoord } from "@/lib/cities/teaser-bounds";
import { projectTeaserLabel } from "@/lib/cities/teaser-label";
import { listProjects } from "@/lib/db/store";
import { isCommercialProject } from "@/lib/marketing/commercial";

export const dynamic = "force-dynamic";

/**
 * Public teaser pin feed for the home map.
 * Locations + Buy Score for coloring only — no contacts.
 *
 * Prefer `/api/teaser/pins/[city]` so CDNs cannot mix cities.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const cityParam = url.searchParams.get("city") || "nyc";
  const picker = await resolvePickerCities();
  const key = cityParam.trim().toLowerCase();
  const city =
    picker.find((c) => c.id === key || c.shortLabel.toLowerCase() === key) ??
    null;
  if (!city?.served || !city.cityCode) {
    return NextResponse.json(
      {
        ok: false,
        error: "City not available",
        reason: city?.comingSoonReason ?? null,
      },
      { status: 404 },
    );
  }

  try {
    const projects = await listProjects({ city: city.cityCode });
    const valid = projects
      .filter((p) => isValidTeaserCoord(p.latitude, p.longitude, city))
      .filter((p) =>
        isCommercialProject(p.occupancy, p.buildingType, p.jobType),
      )
      .sort((a, b) => b.score - a.score);
    const pins = valid.slice(0, TEASER_PIN_LIMIT).map((p) => ({
      id: p.id,
      latitude: p.latitude,
      longitude: p.longitude,
      score: p.score,
      label: projectTeaserLabel(p.jobType, p.occupancy, p.buildingType),
    }));

    return NextResponse.json(
      {
        ok: true,
        city: city.id,
        totalCount: valid.length,
        pins,
      },
      {
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
          "Netlify-Vary": "query=city",
          Vary: "Accept-Encoding",
        },
      },
    );
  } catch (err) {
    console.warn("[teaser/pins] listProjects failed", err);
    return NextResponse.json(
      {
        ok: true,
        city: city.id,
        totalCount: 0,
        pins: [],
        storeError: "database_unreachable",
      },
      {
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
          "Netlify-Vary": "query=city",
          Vary: "Accept-Encoding",
        },
      },
    );
  }
}
