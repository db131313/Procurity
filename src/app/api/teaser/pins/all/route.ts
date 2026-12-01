import { after, NextResponse } from "next/server";
import { PICKER_CITIES } from "@/lib/cities/picker";
import { isValidTeaserCoord } from "@/lib/cities/teaser-bounds";
import { projectTeaserLabel } from "@/lib/cities/teaser-label";
import { listProjects } from "@/lib/db/store";
import { ensureMapDataFresh } from "@/lib/map/ensure-fresh";
import { isCommercialProject } from "@/lib/marketing/commercial";

export const dynamic = "force-dynamic";

const SERVED = PICKER_CITIES.filter((c) => c.served && c.cityCode);

function round4(n: number) {
  return Math.round(n * 10000) / 10000;
}

/**
 * Public home swarm pin feed — compact fields only for every served city.
 * One listProjects() call (no per-city loop). Cached 5 minutes.
 * Pass ?commercial=1 to keep only commercial / mixed-use projects.
 * Freshness sync runs in `after()` so the response can return first.
 */
export async function GET(request: Request) {
  after(() => {
    void ensureMapDataFresh().catch((err) =>
      console.warn("[teaser/pins/all] ensureMapDataFresh", err),
    );
  });

  const commercialOnly =
    new URL(request.url).searchParams.get("commercial") === "1";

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

  const projects = await listProjects();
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
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
