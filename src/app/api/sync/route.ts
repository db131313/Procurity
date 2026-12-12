import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/db/prisma";
import { syncAllCities } from "@/lib/cities/sync-all";
import { syncDobData } from "@/lib/dob/sync";
import { getSyncMeta, listProjects } from "@/lib/db/store";
import { chicagoSource } from "@/lib/sources/chicago";
import { losAngelesSource } from "@/lib/sources/los-angeles";
import { sanFranciscoSource } from "@/lib/sources/san-francisco";
import { bostonSource } from "@/lib/sources/boston";
import { seattleSource } from "@/lib/sources/seattle";
import { fortWorthSource } from "@/lib/sources/fort-worth";
import { miamiDadeSource } from "@/lib/sources/miami-dade";
import { austinSource } from "@/lib/sources/austin";
import { vancouverSource } from "@/lib/sources/vancouver";
import { philadelphiaSource } from "@/lib/sources/philadelphia";
import { newOrleansSource } from "@/lib/sources/new-orleans";
import { portlandSource } from "@/lib/sources/portland";
import { washingtonDcSource } from "@/lib/sources/washington-dc";
import { baltimoreSource } from "@/lib/sources/baltimore";
import { durhamSource } from "@/lib/sources/durham";
import { raleighSource } from "@/lib/sources/raleigh";
import { charlotteSource } from "@/lib/sources/charlotte";
import { nashvilleSource } from "@/lib/sources/nashville";
import { orlandoSource } from "@/lib/sources/orlando";
import { tampaSource } from "@/lib/sources/tampa";
import { memphisSource } from "@/lib/sources/memphis";
import { pittsburghSource } from "@/lib/sources/pittsburgh";
import { bergenSource } from "@/lib/sources/bergen";
import { hudsonSource } from "@/lib/sources/hudson";
import { essexNjSource } from "@/lib/sources/essex-nj";
import { passaicSource } from "@/lib/sources/passaic";
import { unionNjSource } from "@/lib/sources/union-nj";
import { middlesexNjSource } from "@/lib/sources/middlesex-nj";
import { morrisSource } from "@/lib/sources/morris";
import { monmouthSource } from "@/lib/sources/monmouth";
import { somersetSource } from "@/lib/sources/somerset";
import {
  NJ_DCA_SOURCES,
  NJ_DCA_WINDOW_DAYS,
  NJ_WEB_BUDGET_MS,
  syncNjDcaCounty,
} from "@/lib/sources/nj-dca";
import type { DataSource } from "@/lib/sources/types";
import type { CityCode } from "@/lib/db/types";
import { recordCitySync } from "@/lib/map/sync-status";

/** Prefer GitHub Actions for long multi-city sync; Netlify caps sync handlers ~26s. */
export const maxDuration = 26;
export const dynamic = "force-dynamic";

type CityParam =
  | "nyc"
  | "chicago"
  | "los_angeles"
  | "san_francisco"
  | "boston"
  | "seattle"
  | "fort_worth"
  | "miami_dade"
  | "austin"
  | "vancouver"
  | "philadelphia"
  | "new_orleans"
  | "portland"
  | "washington_dc"
  | "baltimore"
  | "durham"
  | "raleigh"
  | "charlotte"
  | "nashville"
  | "orlando"
  | "tampa"
  | "memphis"
  | "pittsburgh"
  | "bergen"
  | "hudson"
  | "essex_nj"
  | "passaic"
  | "union_nj"
  | "middlesex_nj"
  | "morris"
  | "monmouth"
  | "somerset"
  | "all";

const CITY_SOURCES: Partial<Record<CityCode, DataSource>> = {
  chicago: chicagoSource,
  los_angeles: losAngelesSource,
  san_francisco: sanFranciscoSource,
  boston: bostonSource,
  seattle: seattleSource,
  fort_worth: fortWorthSource,
  miami_dade: miamiDadeSource,
  austin: austinSource,
  vancouver: vancouverSource,
  philadelphia: philadelphiaSource,
  new_orleans: newOrleansSource,
  portland: portlandSource,
  washington_dc: washingtonDcSource,
  baltimore: baltimoreSource,
  durham: durhamSource,
  raleigh: raleighSource,
  charlotte: charlotteSource,
  nashville: nashvilleSource,
  orlando: orlandoSource,
  tampa: tampaSource,
  memphis: memphisSource,
  pittsburgh: pittsburghSource,
  bergen: bergenSource,
  hudson: hudsonSource,
  essex_nj: essexNjSource,
  passaic: passaicSource,
  union_nj: unionNjSource,
  middlesex_nj: middlesexNjSource,
  morris: morrisSource,
  monmouth: monmouthSource,
  somerset: somersetSource,
};

/**
 * Authenticated sync for admin / debugging.
 * Production freshness is GitHub Actions (`sync-cities.yml`) — not request-time.
 *
 * POST /api/sync?city=nyc&days=21
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (process.env.NETLIFY && !isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error: "DATABASE_URL required",
        detail:
          "Netlify serverless storage is ephemeral. Set DATABASE_URL (Neon) in Netlify env, redeploy, then sync again.",
      },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const city = (url.searchParams.get("city") || "nyc") as CityParam;
  const days = Number(url.searchParams.get("days") || "21");
  const windowDays = Number.isFinite(days) ? Math.min(90, Math.max(7, days)) : 21;

  const started = Date.now();
  try {
    let result: unknown;
    if (city === "all") {
      result = await syncAllCities(windowDays);
    } else if (city === "nyc") {
      result = await syncDobData(windowDays);
      const count =
        result && typeof result === "object" && "counts" in result
          ? Number((result as { counts?: { projects?: number } }).counts?.projects ?? 0)
          : 0;
      await recordCitySync("nyc", { ok: true, count, error: null });
    } else {
      const source = CITY_SOURCES[city];
      if (!source) {
        return NextResponse.json({ error: `Unknown city: ${city}` }, { status: 400 });
      }
      try {
        const nj = NJ_DCA_SOURCES[city];
        if (nj) {
          // One county per web call with a soft budget; resume via parcel cache.
          const { projects, stats } = await syncNjDcaCounty(nj.opts, {
            days: Math.max(windowDays, NJ_DCA_WINDOW_DAYS),
            budgetMs: NJ_WEB_BUDGET_MS,
          });
          result = {
            ok: true,
            status: stats.partial ? "partial" : "complete",
            city,
            count: projects.length,
            remaining: stats.remaining,
            matchRate: stats.matchRate,
            newestPermitDate: stats.newestPermitDate,
          };
        } else {
          const projects = await source.fetchProjects({ days: windowDays });
          result = { ok: true, status: "complete", city, count: projects.length };
          await recordCitySync(city, {
            ok: true,
            count: projects.length,
            error: null,
          });
        }
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        await recordCitySync(city, { ok: false, error: detail });
        throw err;
      }
    }

    const meta = await getSyncMeta();
    const listed = await listProjects({
      city: city === "all" ? undefined : city,
    });

    return NextResponse.json({
      ok: true,
      city,
      windowDays,
      elapsedMs: Date.now() - started,
      databaseConfigured: isDatabaseConfigured(),
      result,
      projectCount: meta.projectCount || listed.length,
      lastSyncAt: meta.lastSyncAt,
      sample: listed.slice(0, 3).map((p) => ({
        id: p.id,
        city: p.city,
        address: p.address,
        score: p.score,
        borough: p.borough,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack : undefined;
    console.error("[api/sync] failed", error);
    return NextResponse.json(
      {
        error: "Sync failed",
        detail: message,
        stack: process.env.NODE_ENV === "production" ? undefined : stack,
        databaseConfigured: isDatabaseConfigured(),
        elapsedMs: Date.now() - started,
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return POST(request);
}
