import { NextResponse } from "next/server";
import { isValidTeaserCoord } from "@/lib/cities/teaser-bounds";
import { projectTeaserLabel } from "@/lib/cities/teaser-label";
import { resolvePickerCities } from "@/lib/cities/live-served";
import { listProjects } from "@/lib/db/store";
import { isCommercialProject } from "@/lib/marketing/commercial";

export const dynamic = "force-dynamic";

function round4(n: number) {
  return Math.round(n * 10000) / 10000;
}

const CACHE_HEADERS = {
  "Cache-Control":
    "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
};

/**
 * Public home swarm pin feed — compact fields only for every served city.
 * Served flags for signal areas come from live DB counts (≥10).
 * Freshness sync is Actions-only — never run ensureMapDataFresh here.
 */
export async function GET(request: Request) {
  const commercialOnly =
    new URL(request.url).searchParams.get("commercial") === "1";

  try {
    const picker = await resolvePickerCities();
    const SERVED = picker.filter((c) => c.served && c.cityCode);

    const byCityCode = new Map(
      SERVED.map((c) => [c.cityCode as string, c] as const),
    );

    const byCity: Record<string, { totalCount: number; pinCount: number }> = {};
    for (const c of SERVED) {
      byCity[c.id] = { totalCount: 0, pinCount: 0 };
    }

    const pins: Array<{
      id: string;
      city: string;
      latitude: number;
      longitude: number;
      score: number;
      projectType: string;
      commercial: boolean;
    }> = [];

    let projects: Awaited<ReturnType<typeof listProjects>> = [];
    try {
      projects = await listProjects();
    } catch (err) {
      console.warn("[teaser/pins/all] listProjects failed", err);
      return NextResponse.json(
        {
          ok: true,
          cities: SERVED.map((c) => c.id),
          byCity,
          pins: [],
          commercialOnly,
          storeError: "database_unreachable",
        },
        { headers: CACHE_HEADERS },
      );
    }

    for (const p of projects) {
      const city = byCityCode.get(String(p.city));
      if (!city) continue;
      if (!isValidTeaserCoord(p.latitude, p.longitude, city)) continue;
      const commercial = isCommercialProject(
        p.occupancy,
        p.buildingType,
        p.jobType,
      );
      if (commercialOnly && !commercial) continue;
      const bucket = byCity[city.id]!;
      bucket.totalCount += 1;
      bucket.pinCount += 1;
      pins.push({
        id: p.id,
        city: city.id,
        latitude: round4(p.latitude),
        longitude: round4(p.longitude),
        score: p.score,
        projectType: projectTeaserLabel(p.jobType, p.occupancy, p.buildingType),
        commercial,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        cities: SERVED.map((c) => c.id),
        byCity,
        pins,
        commercialOnly,
      },
      { headers: CACHE_HEADERS },
    );
  } catch (err) {
    console.error("[teaser/pins/all]", err);
    return NextResponse.json(
      {
        ok: false,
        cities: [],
        byCity: {},
        pins: [],
        commercialOnly,
        error: "teaser_pins_unavailable",
      },
      { status: 503, headers: CACHE_HEADERS },
    );
  }
}
