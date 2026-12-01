/**
 * Offline / CI city sync — no serverless time limit.
 *
 *   npm run sync:cities -- --city=bergen
 *   npm run sync:cities -- --all
 *   npm run sync:cities -- --diagnose
 *
 * Requires DATABASE_URL. Optional: NJ_SOCRATA_APP_TOKEN.
 */

import { PICKER_CITIES } from "../src/lib/cities/picker";
import { isDatabaseConfigured } from "../src/lib/db/prisma";
import { syncDobData } from "../src/lib/dob/sync";
import { getDataSource } from "../src/lib/sources";
import {
  diagnoseNjCounty,
  funnelNjCounty,
  NJ_DCA_COUNTIES,
  NJ_DCA_SOURCES,
  NJ_DCA_WINDOW_DAYS,
  syncNjDcaCounty,
} from "../src/lib/sources/nj-dca";
import type { CityCode } from "../src/lib/db/types";
import { recordCitySync } from "../src/lib/map/sync-status";

function argValue(flag: string): string | null {
  const argv = process.argv.slice(2);
  const eq = argv.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.slice(flag.length + 1);
  const i = argv.indexOf(flag);
  if (i >= 0 && argv[i + 1] && !argv[i + 1]!.startsWith("-")) {
    return argv[i + 1]!;
  }
  return null;
}

function hasFlag(flag: string): boolean {
  return process.argv.slice(2).includes(flag);
}

async function syncOne(city: string): Promise<void> {
  const started = Date.now();
  console.log(`[sync-city] start ${city}`);

  if (city === "nyc") {
    const r = await syncDobData(90);
    await recordCitySync("nyc", {
      ok: true,
      count: r.counts.projects,
      error: null,
    });
    console.log(
      `[sync-city] nyc ok count=${r.counts.projects} ${Date.now() - started}ms`,
    );
    return;
  }

  const nj = NJ_DCA_SOURCES[city];
  if (nj) {
    // No budget — run to completion (parcel cache flushes every 25).
    const { projects, stats } = await syncNjDcaCounty(nj.opts, {
      days: NJ_DCA_WINDOW_DAYS,
    });
    console.log(
      `[sync-city] ${city} ok count=${projects.length} matchRate=${(stats.matchRate * 100).toFixed(1)}% newest=${stats.newestPermitDate} window=${stats.windowStart} ${Date.now() - started}ms`,
    );
    return;
  }

  const source = getDataSource(city as never);
  if (!source) {
    throw new Error(`No adapter for city=${city}`);
  }
  const projects = await source.fetchProjects({ days: 90 });
  await recordCitySync(city, {
    ok: true,
    count: projects.length,
    error: null,
  });
  console.log(
    `[sync-city] ${city} ok count=${projects.length} ${Date.now() - started}ms`,
  );
}

async function diagnoseAll(): Promise<void> {
  console.log("[sync-city] diagnose NJ counties");
  for (const county of NJ_DCA_COUNTIES) {
    const r = await diagnoseNjCounty(county);
    console.log(
      JSON.stringify({
        county,
        newestPermitDate: r.newestPermitDate,
        windowStart: r.windowStart,
        counts: r.counts,
        dcaRows: r.dcaRows,
        commercialRows: r.commercialRows,
        matched: r.matched,
        matchRate: Number(r.matchRate.toFixed(3)),
        samples: r.samples.map((s) => ({
          address: s.address,
          lat: s.lat,
          lng: s.lng,
          muniname: s.row.muniname,
          permitdate: s.row.permitdate,
        })),
      }),
    );
  }
}

async function funnelAll(): Promise<void> {
  console.log("[sync-city] NJ funnel (why counties land at few rows)");
  console.log(
    [
      "county",
      "newest",
      "windowStart",
      ...[
        "dca_in_window",
        "after_cost",
        "after_use_group_sql",
        "fetched_capped",
        "after_commercial",
        "after_parcel",
        "after_bounds",
        "final",
      ],
    ].join("\t"),
  );
  for (const county of NJ_DCA_COUNTIES) {
    const r = await funnelNjCounty(county, NJ_DCA_WINDOW_DAYS);
    const counts = Object.fromEntries(
      r.stages.map((s) => [s.stage, s.count]),
    );
    console.log(
      [
        county,
        r.newestPermitDate,
        r.windowStart,
        counts.dca_in_window ?? "",
        counts[`after_cost_gt_25000`] ?? counts.after_cost ?? "",
        counts.after_use_group_sql ?? "",
        counts.fetched_capped ?? "",
        counts.after_isNjDcaCommercialRow ?? "",
        counts.after_parcel_match ?? "",
        counts.after_bounds_check ?? "",
        counts.final_projects ?? "",
      ].join("\t"),
    );
    console.log(JSON.stringify(r));
  }
}

async function main() {
  if (
    !isDatabaseConfigured() &&
    !hasFlag("--diagnose") &&
    !hasFlag("--funnel")
  ) {
    console.error(
      "[sync-city] DATABASE_URL is required (except --diagnose / --funnel).",
    );
    process.exit(1);
  }

  if (hasFlag("--diagnose")) {
    await diagnoseAll();
    return;
  }

  if (hasFlag("--funnel")) {
    await funnelAll();
    return;
  }

  const city = argValue("--city");
  const all = hasFlag("--all");

  if (!city && !all) {
    console.error(
      "Usage: npm run sync:cities -- --city=<code> | --all | --diagnose | --funnel",
    );
    process.exit(1);
  }

  if (all) {
    const codes = PICKER_CITIES.filter((c) => c.served && c.cityCode).map(
      (c) => c.cityCode as CityCode,
    );
    // NYC first, then metros, then NJ (slow).
    const nj = new Set(Object.keys(NJ_DCA_SOURCES));
    const ordered = [
      ...codes.filter((c) => c === "nyc"),
      ...codes.filter((c) => c !== "nyc" && !nj.has(c)),
      ...codes.filter((c) => nj.has(c)),
    ];
    for (const c of ordered) {
      try {
        await syncOne(c);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[sync-city] ${c} FAILED`, msg);
        await recordCitySync(c, { ok: false, error: msg });
      }
    }
    return;
  }

  await syncOne(city!);
}

main().catch((err) => {
  console.error("[sync-city] fatal", err);
  process.exit(1);
});
