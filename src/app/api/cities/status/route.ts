import { NextResponse } from "next/server";
import { getLiveCityStatuses } from "@/lib/cities/live-served";
import { peekMapFreshness } from "@/lib/map/ensure-fresh";

export const dynamic = "force-dynamic";

/**
 * Public served / coming-soon status driven by live project counts.
 * Includes a cheap freshness peek (no sync) for stale / missing diagnostics.
 */
export async function GET() {
  try {
    const [cities, freshness] = await Promise.all([
      getLiveCityStatuses(),
      peekMapFreshness().catch(() => null),
    ]);
    return NextResponse.json(
      {
        ok: true,
        cities,
        freshness: freshness
          ? {
              empty: freshness.empty,
              stale: freshness.stale,
              missing: freshness.missing,
              projectCount: freshness.projectCount,
              lastSyncAt: freshness.lastSyncAt,
              reachable: freshness.reachable,
            }
          : null,
      },
      {
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
        },
      },
    );
  } catch (err) {
    console.error("[cities/status]", err);
    return NextResponse.json(
      {
        ok: false,
        cities: [],
        freshness: null,
        error: "status_unavailable",
      },
      {
        status: 503,
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  }
}
