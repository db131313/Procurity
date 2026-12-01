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
import { bergenSource } from "@/lib/sources/bergen";
import { hudsonSource } from "@/lib/sources/hudson";
import { essexNjSource } from "@/lib/sources/essex-nj";
import { passaicSource } from "@/lib/sources/passaic";
import { unionNjSource } from "@/lib/sources/union-nj";
import { middlesexNjSource } from "@/lib/sources/middlesex-nj";
import { morrisSource } from "@/lib/sources/morris";
import { monmouthSource } from "@/lib/sources/monmouth";
import { somersetSource } from "@/lib/sources/somerset";
import { syncDobData } from "@/lib/dob/sync";
import type { CityCode } from "@/lib/db/types";
import type { DataSource } from "@/lib/sources/types";

const TARGET_CITIES = [
  "nyc",
  "chicago",
  "los_angeles",
  "san_francisco",
  "boston",
  "seattle",
  "fort_worth",
  "miami_dade",
  "austin",
  "vancouver",
  "philadelphia",
  "new_orleans",
  "portland",
  "bergen",
  "hudson",
  "essex_nj",
  "passaic",
  "union_nj",
  "middlesex_nj",
  "morris",
  "monmouth",
  "somerset",
] as const satisfies readonly CityCode[];

/**
 * Sync NYC (DOB) + open-data city adapters + NJ DCA counties.
 * Houston / Dallas / Phoenix / Denver held (stale or no coordinates).
 */
export async function syncAllCities(days = 90) {
  const results: Record<string, { ok: boolean; count: number; error?: string }> =
    {};

  try {
    const nyc = await syncDobData(days);
    results.nyc = { ok: true, count: nyc.counts.projects };
  } catch (err) {
    results.nyc = {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : "nyc sync failed",
    };
  }

  const metro: { id: CityCode; source: DataSource }[] = [
    { id: "chicago", source: chicagoSource },
    { id: "los_angeles", source: losAngelesSource },
    { id: "san_francisco", source: sanFranciscoSource },
    { id: "boston", source: bostonSource },
    { id: "seattle", source: seattleSource },
    { id: "fort_worth", source: fortWorthSource },
    { id: "miami_dade", source: miamiDadeSource },
    { id: "austin", source: austinSource },
    { id: "vancouver", source: vancouverSource },
    { id: "philadelphia", source: philadelphiaSource },
    { id: "new_orleans", source: newOrleansSource },
    { id: "portland", source: portlandSource },
  ];

  const nj: { id: CityCode; source: DataSource }[] = [
    { id: "bergen", source: bergenSource },
    { id: "hudson", source: hudsonSource },
    { id: "essex_nj", source: essexNjSource },
    { id: "passaic", source: passaicSource },
    { id: "union_nj", source: unionNjSource },
    { id: "middlesex_nj", source: middlesexNjSource },
    { id: "morris", source: morrisSource },
    { id: "monmouth", source: monmouthSource },
    { id: "somerset", source: somersetSource },
  ];

  // Major metros first in parallel, then NJ (parcel-bound) in smaller batches.
  await Promise.all(
    metro.map(async ({ id, source }) => {
      try {
        const projects = await source.fetchProjects({ days });
        results[id] = { ok: true, count: projects.length };
      } catch (err) {
        results[id] = {
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : `${id} sync failed`,
        };
      }
    }),
  );

  const batchSize = 3;
  for (let i = 0; i < nj.length; i += batchSize) {
    const batch = nj.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async ({ id, source }) => {
        try {
          const projects = await source.fetchProjects({ days });
          results[id] = { ok: true, count: projects.length };
        } catch (err) {
          results[id] = {
            ok: false,
            count: 0,
            error: err instanceof Error ? err.message : `${id} sync failed`,
          };
        }
      }),
    );
  }

  return {
    ok: Object.values(results).some((r) => r.ok),
    cities: TARGET_CITIES,
    results,
  };
}
