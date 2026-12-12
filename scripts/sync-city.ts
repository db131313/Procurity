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

async function diagnoseSignals() {
  const {
    fetchNySlaSignals,
    fetchCtLiquorSignals,
    NY_SLA_URL,
    CT_LIQUOR_URL,
  } = await import("@/lib/sources/business-signals");
  const city = argValue("--city");
  const targets = city
    ? [city]
    : ["nassau", "suffolk", "westchester", "fairfield_ct"];

  let failed = false;
  for (const code of targets) {
    console.log(`\n===== diagnose-signals ${code} =====`);
    const started = Date.now();
    try {
      if (code === "fairfield_ct") {
        const { projects, stats } = await fetchCtLiquorSignals({
          city: "Stamford",
          limit: 500,
        });
        console.log(
          JSON.stringify(
            {
              city: code,
              httpStatus: stats.fetched > 0 ? 200 : null,
              url: stats.url || CT_LIQUOR_URL,
              where: stats.where,
              fetched: stats.fetched,
              geocoded: stats.geocoded,
              geocodeMiss: stats.geocodeMiss,
              parcelKept: stats.parcelKept,
              parcelDropped: stats.parcelDropped,
              classifyDropped: stats.classifyDropped,
              renewalDropped: stats.renewalDropped,
              staleDropped: stats.staleDropped,
              kept: stats.kept,
              projects: projects.length,
              scoreHistogram: stats.scoreHistogram,
              credentialPrefixCounts: stats.credentialPrefixCounts,
              sampleKept: stats.sampleKept,
              expectedFields: stats.expectedFields,
              missingFields: stats.missingFields,
              sampleRaw: stats.sampleRaw,
              durationMs: Date.now() - started,
            },
            null,
            2,
          ),
        );
        if (stats.fetched === 0 || stats.missingFields.length) {
          failed = true;
          console.error(
            `FAIL ${code}: fetched=${stats.fetched} missingFields=${stats.missingFields.join(",")}`,
          );
        }
      } else if (
        code === "nassau" ||
        code === "suffolk" ||
        code === "westchester"
      ) {
        const { projects, stats } = await fetchNySlaSignals(code, {
          limit: 800,
          months: 24,
        });
        console.log(
          JSON.stringify(
            {
              city: code,
              httpStatus: stats.fetched > 0 ? 200 : null,
              url: stats.url || NY_SLA_URL,
              where: stats.where,
              monthsWindow: stats.monthsWindow,
              fetched: stats.fetched,
              withCoords: stats.withCoords,
              geocoded: stats.geocoded,
              geocodeMiss: stats.geocodeMiss,
              parcelKept: stats.parcelKept,
              parcelDropped: stats.parcelDropped,
              parcelSkipped: stats.parcelSkipped,
              classifyDropped: stats.classifyDropped,
              renewalDropped: stats.renewalDropped,
              staleDropped: stats.staleDropped,
              kept: stats.kept,
              projects: projects.length,
              scoreHistogram: stats.scoreHistogram,
              sampleKept: stats.sampleKept,
              expectedFields: stats.expectedFields,
              missingFields: stats.missingFields,
              sampleRaw: stats.sampleRaw,
              durationMs: Date.now() - started,
            },
            null,
            2,
          ),
        );
        if (stats.fetched === 0 || stats.missingFields.length) {
          failed = true;
          console.error(
            `FAIL ${code}: fetched=${stats.fetched} missingFields=${stats.missingFields.join(",")}`,
          );
        }
      } else {
        console.error(`Unknown signal city: ${code}`);
        failed = true;
      }
    } catch (err) {
      failed = true;
      console.error(
        `FAIL ${code}:`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  if (failed) process.exit(1);
}

async function commercialAudit() {
  const { auditPermits, formatAuditMarkdown } = await import(
    "@/lib/data/commercial-audit"
  );
  const { writeFile, mkdir } = await import("node:fs/promises");
  const { join } = await import("node:path");
  type Raw = import("@/lib/cities/score-permits").RawCityPermit;

  const cityFilter = argValue("--city");

  // Fixture samples mirror confirmed live field shapes (offline-safe fallback).
  const fixtures: Record<string, Raw[]> = {
    nyc: [
      {
        id: "n1",
        address: "100 Broadway",
        latitude: 40.7,
        longitude: -74.0,
        occupancy: "Other",
        buildingType: "Other",
        description: "Commercial alteration",
        workType: "ALT",
        sourceDataset: "w9ak-ipjd",
      },
      {
        id: "n2",
        address: "12 Oak St",
        latitude: 40.7,
        longitude: -74.0,
        occupancy: "1 Family",
        buildingType: "1 Family",
        description: "Roof replacement",
        workType: "ALT",
        sourceDataset: "w9ak-ipjd",
      },
      {
        id: "n3",
        address: "9 Mystery Rd",
        latitude: 40.7,
        longitude: -74.0,
        description: "General construction",
        workType: "ALT",
        sourceDataset: "w9ak-ipjd",
      },
      {
        id: "n4",
        address: "500 Home Depot Blvd",
        latitude: 40.7,
        longitude: -74.0,
        occupancy: "Other",
        buildingType: "Other",
        description: "Home Depot warehouse fit-out",
        workType: "NB",
        sourceDataset: "w9ak-ipjd",
      },
    ],
    chicago: [
      {
        id: "c1",
        address: "200 N Michigan",
        latitude: 41.88,
        longitude: -87.62,
        occupancy: "COMMERCIAL",
        buildingType: "COMMERCIAL",
        permitType: "PERMIT - RENOVATION/ALTERATION",
        workType: "COMMERCIAL",
        description: "Office renovation",
        sourceDataset: "chicago-building-permits",
      },
      {
        id: "c2",
        address: "12 Oak",
        latitude: 41.88,
        longitude: -87.62,
        occupancy: "RESIDENTIAL",
        buildingType: "RESIDENTIAL",
        permitType: "PERMIT - RENOVATION/ALTERATION",
        workType: "RESIDENTIAL",
        description: "Single family remodel",
        sourceDataset: "chicago-building-permits",
      },
      {
        id: "c3",
        address: "88 State",
        latitude: 41.88,
        longitude: -87.62,
        permitType: "PERMIT - SIGNS",
        description: "Sign installation",
        sourceDataset: "chicago-building-permits",
      },
    ],
    austin: [
      {
        id: "a1",
        address: "400 Congress",
        latitude: 30.27,
        longitude: -97.74,
        occupancy: "Commercial",
        buildingType: "Commercial",
        permitType: "Building Permit",
        description: "Shell building",
        sourceDataset: "austin-issued-construction-permits",
      },
      {
        id: "a2",
        address: "12 Oak",
        latitude: 30.27,
        longitude: -97.74,
        occupancy: "Residential",
        buildingType: "Residential",
        permitType: "Building Permit",
        description: "New single family",
        sourceDataset: "austin-issued-construction-permits",
      },
      {
        id: "a3",
        address: "9 Mystery",
        latitude: 30.27,
        longitude: -97.74,
        permitType: "Building Permit",
        description: "Interior remodel",
        sourceDataset: "austin-issued-construction-permits",
      },
    ],
    seattle: [
      {
        id: "s1",
        address: "500 Pike",
        latitude: 47.61,
        longitude: -122.33,
        occupancy: "Non-Residential",
        buildingType: "Commercial",
        description: "Retail TI",
        sourceDataset: "seattle-building-permits",
      },
      {
        id: "s2",
        address: "12 Oak",
        latitude: 47.61,
        longitude: -122.33,
        occupancy: "Residential",
        buildingType: "Single Family/Duplex",
        description: "Addition",
        sourceDataset: "seattle-building-permits",
      },
      {
        id: "s3",
        address: "9 Mystery",
        latitude: 47.61,
        longitude: -122.33,
        description: "Mechanical",
        sourceDataset: "seattle-building-permits",
      },
    ],
    los_angeles: [
      {
        id: "l1",
        address: "100 S Spring",
        latitude: 34.05,
        longitude: -118.24,
        occupancy: "Commercial",
        buildingType: "Commercial",
        permitType: "Bldg-Alter/Repair",
        description: "Tenant improvement",
        sourceDataset: "la-building-permits",
      },
      {
        id: "l2",
        address: "12 Oak",
        latitude: 34.05,
        longitude: -118.24,
        occupancy: "1 or 2 Family Dwelling",
        buildingType: "1 or 2 Family Dwelling",
        description: "ADU",
        sourceDataset: "la-building-permits",
      },
    ],
    san_francisco: [
      {
        id: "sf1",
        address: "1 Market",
        latitude: 37.79,
        longitude: -122.39,
        occupancy: "B",
        buildingType: "office",
        description: "Office TI",
        sourceDataset: "sf-building-permits",
      },
      {
        id: "sf2",
        address: "2 Mission",
        latitude: 37.79,
        longitude: -122.39,
        occupancy: "R-2,B",
        buildingType: "apartments",
        description: "Mixed use alteration",
        sourceDataset: "sf-building-permits",
      },
      {
        id: "sf3",
        address: "12 Oak",
        latitude: 37.79,
        longitude: -122.39,
        occupancy: "R-3",
        buildingType: "1 family dwelling",
        description: "Deck",
        sourceDataset: "sf-building-permits",
      },
    ],
    miami_dade: [
      {
        id: "m1",
        address: "100 Biscayne",
        latitude: 25.78,
        longitude: -80.19,
        occupancy: "Commercial",
        description: "COMMERCIAL HOODS",
        sourceDataset: "miami-dade-county-building-permits",
      },
      {
        id: "m2",
        address: "12 Oak",
        latitude: 25.78,
        longitude: -80.19,
        occupancy: "Residential",
        description: "SWIMMING POOLS",
        sourceDataset: "miami-dade-county-building-permits",
      },
    ],
    bergen: [
      {
        id: "b1",
        address: "200 Broad",
        latitude: 40.89,
        longitude: -74.07,
        occupancy: "Business",
        description: "Tenant fit-out",
        sourceDataset: "nj-dca-w9se-dmra",
      },
      {
        id: "b2",
        address: "12 Oak",
        latitude: 40.89,
        longitude: -74.07,
        occupancy: "1&2 Family",
        description: "Kitchen remodel",
        sourceDataset: "nj-dca-w9se-dmra",
      },
      {
        id: "b3",
        address: "9 Mystery",
        latitude: 40.89,
        longitude: -74.07,
        description: "Alteration",
        sourceDataset: "nj-dca-w9se-dmra",
      },
    ],
    nassau: [
      {
        id: "na1",
        address: "20 E Park Ave",
        latitude: 40.5884,
        longitude: -73.66326,
        occupancy: "Commercial",
        buildingType: "Restaurant",
        description: "SHORE HOUSE — Restaurant — Signal: NY SLA",
        permitType: "New business signal",
        sourceDataset: "ny-sla-licenses",
      },
      {
        id: "na2",
        address: "12 Oak St",
        latitude: 40.7,
        longitude: -73.6,
        occupancy: "Residential",
        buildingType: "Home",
        description: "Home wine — Farm winery home",
        permitType: "New business signal",
        sourceDataset: "ny-sla-licenses",
      },
    ],
    suffolk: [
      {
        id: "su1",
        address: "100 Main St",
        latitude: 40.85,
        longitude: -73.1,
        occupancy: "Commercial",
        buildingType: "Restaurant",
        description: "Signal: NY SLA Restaurant",
        permitType: "New business signal",
        sourceDataset: "ny-sla-licenses",
      },
      {
        id: "su2",
        address: "9 Mystery",
        latitude: 40.85,
        longitude: -73.1,
        description: "Unknown use",
        permitType: "New business signal",
        sourceDataset: "ny-sla-licenses",
      },
    ],
    westchester: [
      {
        id: "we1",
        address: "200 Main St",
        latitude: 41.03,
        longitude: -73.76,
        occupancy: "Commercial",
        buildingType: "Bar",
        description: "Signal: NY SLA Bar",
        permitType: "New business signal",
        sourceDataset: "ny-sla-licenses",
      },
      {
        id: "we2",
        address: "12 Residential Ln",
        latitude: 41.03,
        longitude: -73.76,
        occupancy: "1 Family",
        buildingType: "1 Family",
        description: "Homeowner work",
        permitType: "New business signal",
        sourceDataset: "ny-sla-licenses",
      },
    ],
    fairfield_ct: [
      {
        id: "ct1",
        address: "200 Atlantic St",
        latitude: 41.05,
        longitude: -73.54,
        occupancy: "Commercial",
        buildingType: "Commercial",
        description: "Signal: CT liquor permit",
        permitType: "New business signal",
        sourceDataset: "ct-liquor-permits",
      },
      {
        id: "ct2",
        address: "PO BOX 68",
        latitude: 41.05,
        longitude: -73.54,
        occupancy: "Residential",
        buildingType: "Home",
        description: "Home-based",
        permitType: "New business signal",
        sourceDataset: "ct-liquor-permits",
      },
    ],
  };

  const EAST_AUDIT = [
    "washington_dc",
    "baltimore",
    "durham",
    "raleigh",
    "charlotte",
    "nashville",
    "orlando",
    "tampa",
    "memphis",
    "pittsburgh",
    "bergen",
  ];
  const cities = cityFilter
    ? [cityFilter]
    : [...new Set([...Object.keys(fixtures), ...EAST_AUDIT])];

  const {
    fetchSocrataRows,
    fetchArcGisFeatures,
    mapAustinRow,
    mapLaRow,
    mapSeattleRow,
    mapSanFranciscoRow,
    mapMiamiDadeFeature,
    mapChicagoRow,
    arcGisDateLiteral,
  } = await import("@/lib/cities/fetch");
  const {
    mapNySlaRowToRaw,
    mapCtLiquorRowToRaw,
    NY_SLA_URL,
    CT_LIQUOR_URL,
  } = await import("@/lib/sources/business-signals");
  const {
    mapBaltimoreFeature,
    mapCharlotteFeature,
    mapDurhamFeature,
    mapMemphisFeature,
    mapNashvilleFeature,
    mapOrlandoRow,
    mapPittsburghRow,
    mapRaleighFeature,
    mapTampaFeature,
    mapWashingtonDcFeature,
  } = await import("@/lib/cities/east-mappers");

  async function liveRaw(city: string): Promise<Raw[] | null> {
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    try {
      if (
        city === "nassau" ||
        city === "suffolk" ||
        city === "westchester"
      ) {
        const county =
          city === "nassau"
            ? "Nassau"
            : city === "suffolk"
              ? "Suffolk"
              : "Westchester";
        const since24 = new Date(Date.now() - 24 * 30 * 86400000)
          .toISOString()
          .slice(0, 10);
        const rows = await fetchSocrataRows(
          NY_SLA_URL,
          {
            $order: "originalissuedate DESC",
            $where: `premisescounty='${county}' AND originalissuedate >= '${since24}'`,
          },
          { limit: 200, throwOnError: true },
        );
        const out: Raw[] = [];
        for (const row of rows) {
          const geo = row.georeference as
            | { coordinates?: [number, number] }
            | undefined;
          const lng = Number(geo?.coordinates?.[0]);
          const lat = Number(geo?.coordinates?.[1]);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          const mapped = mapNySlaRowToRaw(row, city, { lat, lng });
          if (mapped) out.push(mapped);
        }
        return out;
      }
      if (city === "fairfield_ct") {
        const rows = await fetchSocrataRows(
          CT_LIQUOR_URL,
          {
            $where:
              "upper(status)='ACTIVE' AND upper(permit_city) like '%STAMFORD%'",
          },
          { limit: 200, throwOnError: true },
        );
        const out: Raw[] = [];
        for (const row of rows) {
          // Audit uses mapped fields; coords are placeholders when geocode skipped
          const mapped = mapCtLiquorRowToRaw(row, {
            lat: 41.05,
            lng: -73.54,
          });
          if (mapped) out.push(mapped);
        }
        return out;
      }
      if (city === "seattle") {
        const rows = await fetchSocrataRows(
          "https://data.seattle.gov/resource/76t5-zqzr.json",
          {
            $order: "issueddate DESC",
            $where: "latitude IS NOT NULL AND longitude IS NOT NULL",
          },
          { limit: 200 },
        );
        return rows
          .map(mapSeattleRow)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "austin") {
        const rows = await fetchSocrataRows(
          "https://data.austintexas.gov/resource/3syk-w9eu.json",
          {
            $order: "issue_date DESC",
            $where: `latitude IS NOT NULL AND longitude IS NOT NULL AND issue_date >= '${since}'`,
          },
          { limit: 200 },
        );
        return rows
          .map(mapAustinRow)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "los_angeles") {
        const since365 = new Date(Date.now() - 365 * 86400000)
          .toISOString()
          .slice(0, 10);
        const rows = await fetchSocrataRows(
          "https://data.lacity.org/resource/pi9x-tg5x.json",
          {
            $order: "issue_date DESC",
            $where: `lat IS NOT NULL AND lon IS NOT NULL AND issue_date >= '${since365}' AND permit_sub_type = 'Commercial'`,
          },
          { limit: 400, throwOnError: true },
        );
        return rows
          .map(mapLaRow)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "bergen") {
        const since365 = new Date(Date.now() - 365 * 86400000)
          .toISOString()
          .slice(0, 10);
        const today = new Date().toISOString().slice(0, 10);
        const rows = await fetchSocrataRows(
          "https://data.nj.gov/resource/w9se-dmra.json",
          {
            $order: "permitdate DESC",
            $where: `county='BERGEN' AND permitdate>='${since365}' AND permitdate<='${today}' AND constcost>25000 AND upper(usegroup) not like 'R-3%' AND upper(usegroup) not like 'R-4%' AND upper(usegroup) not like 'R-5%'`,
          },
          { limit: 400, throwOnError: true },
        );
        return rows
          .map((row) => {
            const id = String(row.permitno || row.recordid || row.pk || "");
            const address = String(row.muniname || "Bergen");
            return {
              id,
              address,
              latitude: 40.9,
              longitude: -74.05,
              occupancy: String(row.usegroup || "") || null,
              buildingType:
                String(row.usegroupdesc || row.usegroup || "") || null,
              description:
                String(row.censusdesc || row.permittypedesc || "") || null,
              permitType: String(row.permittypedesc || "") || null,
              workType: String(row.censusdesc || "") || null,
              estimatedJobCost: Number(row.constcost) || null,
              filingDate: String(row.permitdate || "") || null,
              sourceDataset: "nj-dca-w9se-dmra",
            } as Raw;
          })
          .filter((p) => p.id);
      }
      if (city === "san_francisco") {
        const rows = await fetchSocrataRows(
          "https://data.sf.gov/resource/p4e4-a5a7.json",
          {
            $order: "filed_date DESC",
            $where: `location IS NOT NULL AND filed_date >= '${since}'`,
          },
          { limit: 200 },
        );
        return rows
          .map(mapSanFranciscoRow)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "chicago") {
        const rows = await fetchSocrataRows(
          "https://data.cityofchicago.org/resource/ydr8-5enu.json",
          {
            $order: "issue_date DESC",
            $where: `latitude IS NOT NULL AND longitude IS NOT NULL AND issue_date >= '${since}'`,
          },
          { limit: 200 },
        );
        return rows
          .map(mapChicagoRow)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "miami_dade") {
        const features = await fetchArcGisFeatures(
          "https://gisweb.miamidade.gov/arcgis/rest/services/MD_LandInformation/MapServer/1",
          {
            where: `ISSUDATE >= ${arcGisDateLiteral(90)}`,
            orderByFields: "ISSUDATE DESC",
          },
          { limit: 200 },
        );
        return features
          .map(mapMiamiDadeFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "washington_dc") {
        const feats = await fetchArcGisFeatures(
          "https://maps2.dcgis.dc.gov/dcgis/rest/services/FEEDS/DCRA/FeatureServer/18",
          { where: "LATITUDE IS NOT NULL" },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapWashingtonDcFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "baltimore") {
        const feats = await fetchArcGisFeatures(
          "https://baltegis.baltimorecity.gov/mapping/rest/services/Housing/DHCD_Open_Baltimore_Datasets/FeatureServer/3",
          {
            where: `(ExistingUse LIKE '%Commercial%' OR ProposedUse LIKE '%Commercial%') AND IssuedDate >= ${arcGisDateLiteral(365)}`,
            orderByFields: "IssuedDate DESC",
          },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapBaltimoreFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "durham") {
        const feats = await fetchArcGisFeatures(
          "https://services2.arcgis.com/G5vR3cOjh6g2Ed8E/arcgis/rest/services/Permits/FeatureServer/13",
          { where: "1=1", orderByFields: "OBJECTID DESC" },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapDurhamFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "raleigh") {
        const feats = await fetchArcGisFeatures(
          "https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Building_Permits_Issued_Past_180_Days/FeatureServer/0",
          {
            where:
              "permitclassmapped = 'Non-Residential' AND permittypemapped = 'Building' AND latitude_perm IS NOT NULL",
            orderByFields: "issueddate DESC",
          },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapRaleighFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "charlotte") {
        const feats = await fetchArcGisFeatures(
          "https://gis.charlottenc.gov/arcgis/rest/services/PLN/LandDevCommercialProjects/MapServer/0",
          { where: "1=1", orderByFields: "OpenDate DESC" },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapCharlotteFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "nashville") {
        const feats = await fetchArcGisFeatures(
          "https://services2.arcgis.com/HdTo6HJqh92wn4D8/arcgis/rest/services/Building_Permits_Issued_2/FeatureServer/0",
          {
            where: `Date_Issued >= ${arcGisDateLiteral(365)} AND Lat IS NOT NULL AND Permit_Type_Description LIKE '%Commercial%'`,
            orderByFields: "Date_Issued DESC",
          },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapNashvilleFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "orlando") {
        const since365 = new Date(Date.now() - 365 * 86400000)
          .toISOString()
          .slice(0, 10);
        const rows = await fetchSocrataRows(
          "https://data.cityoforlando.net/resource/ryhf-m453.json",
          {
            $where: `application_type='Building Permit' AND plan_review_type='Commercial' AND issue_permit_date >= '${since365}'`,
            $order: "issue_permit_date DESC",
          },
          { limit: 100, throwOnError: true },
        );
        // Audit: only rows with injectible coords skipped — use synthetic point for classifier sample
        return rows
          .map((row) =>
            mapOrlandoRow({
              ...row,
              location: { coordinates: [-81.38, 28.54], type: "Point" },
            }),
          )
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "tampa") {
        const feats = await fetchArcGisFeatures(
          "https://maps.hillsboroughcounty.org/arcgis/rest/services/PermitsPlus/ResidentialCommericalIssuedPermitsCertOccMapService/MapServer/0",
          { where: "PERMIT_TYPE = 'Commercial'", orderByFields: "OBJECTID DESC" },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapTampaFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "memphis") {
        const feats = await fetchArcGisFeatures(
          "https://services2.arcgis.com/saWmpKJIUAjyyNVc/arcgis/rest/services/DPD_Building_Permits/FeatureServer/0",
          {
            where: `Issued_Date >= ${arcGisDateLiteral(365)} AND Latitude IS NOT NULL AND Sub_Type <> 'Residential'`,
            orderByFields: "Issued_Date DESC",
          },
          { limit: 200, pageSize: 200, throwOnError: true },
        );
        return feats
          .map(mapMemphisFeature)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "pittsburgh") {
        const since365 = new Date(Date.now() - 365 * 86400000)
          .toISOString()
          .slice(0, 10);
        const sql = `SELECT * FROM "f4d1177a-f597-4c32-8cbf-7885f56253f6" WHERE commercial_or_residential = 'Commercial' AND latitude IS NOT NULL AND issue_date >= '${since365}' AND (permit_type = 'BUILDING' OR permit_type = 'Building & Development Application') ORDER BY issue_date DESC LIMIT 200`;
        const res = await fetch(
          `https://data.wprdc.org/api/3/action/datastore_search_sql?sql=${encodeURIComponent(sql)}`,
          { headers: { Accept: "application/json" } },
        );
        const json = (await res.json()) as {
          success?: boolean;
          result?: { records?: Record<string, unknown>[] };
        };
        const rows = json.result?.records ?? [];
        return rows
          .map(mapPittsburghRow)
          .filter((p): p is NonNullable<typeof p> => p != null);
      }
      if (city === "nyc") {
        const rows = await fetchSocrataRows(
          "https://data.cityofnewyork.us/resource/w9ak-ipjd.json",
          {
            $order: "filing_date DESC",
            $where: "latitude IS NOT NULL AND longitude IS NOT NULL",
            $select:
              "job_filing_number,building_type,job_type,job_description,house_no,street_name,latitude,longitude,borough,postcode,filing_date,initial_cost",
          },
          { limit: 200 },
        );
        const out: Raw[] = [];
        for (const row of rows) {
          const id = String(row.job_filing_number ?? "");
          const lat = Number(row.latitude);
          const lng = Number(row.longitude);
          const address = [row.house_no, row.street_name]
            .filter(Boolean)
            .join(" ");
          if (
            !id ||
            !address ||
            !Number.isFinite(lat) ||
            !Number.isFinite(lng)
          ) {
            continue;
          }
          out.push({
            id,
            address,
            latitude: lat,
            longitude: lng,
            occupancy: String(row.building_type ?? "") || null,
            buildingType: String(row.building_type ?? "") || null,
            description: String(row.job_description ?? "") || null,
            permitType: String(row.job_type ?? "") || null,
            workType: String(row.job_type ?? "") || null,
            sourceDataset: "w9ak-ipjd",
          });
        }
        return out;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[sync-city] commercial-audit ${city} live failed: ${msg}`);
    }
    return null;
  }

  const reports = [];
  for (const city of cities) {
    let rows = fixtures[city] ?? [];
    const live = await liveRaw(city);
    if (live && live.length > 0) {
      rows = live;
      console.log(
        `[sync-city] commercial-audit ${city}: live raw sample n=${rows.length}`,
      );
    } else if (fixtures[city]) {
      console.log(
        `[sync-city] commercial-audit ${city}: fixture sample n=${rows.length}`,
      );
    }
    if (!rows.length) {
      console.warn(`[sync-city] commercial-audit ${city}: no rows, skipping`);
      continue;
    }
    reports.push(auditPermits(city, rows));
  }

  const md = formatAuditMarkdown(reports);
  const docsDir = join(process.cwd(), "docs");
  await mkdir(docsDir, { recursive: true });
  const outPath = join(docsDir, "commercial-audit.md");
  await writeFile(outPath, md, "utf8");
  console.log(md);
  console.log(`[sync-city] wrote ${outPath}`);

  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    await writeFile(summaryPath, md, { flag: "a" });
  }
}

async function main() {
  if (
    !isDatabaseConfigured() &&
    !hasFlag("--diagnose") &&
    !hasFlag("--funnel") &&
    !hasFlag("--commercial-audit") &&
    !hasFlag("--diagnose-signals")
  ) {
    console.error(
      "[sync-city] DATABASE_URL is required (except --diagnose / --funnel / --commercial-audit / --diagnose-signals).",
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

  if (hasFlag("--diagnose-signals")) {
    await diagnoseSignals();
    return;
  }

  if (hasFlag("--commercial-audit")) {
    await commercialAudit();
    return;
  }

  const city = argValue("--city");
  const all = hasFlag("--all");

  if (!city && !all) {
    console.error(
      "Usage: npm run sync:cities -- --city=<code> | --all | --diagnose | --funnel | --commercial-audit | --diagnose-signals",
    );
    process.exit(1);
  }

  if (all) {
    const signalCodes = ["nassau", "suffolk", "westchester", "fairfield_ct"] as CityCode[];
    const codes = [
      ...PICKER_CITIES.filter((c) => c.served && c.cityCode).map(
        (c) => c.cityCode as CityCode,
      ),
      ...signalCodes,
    ];
    // de-dupe
    const seen = new Set<string>();
    const unique = codes.filter((c) => {
      if (seen.has(c)) return false;
      seen.add(c);
      return true;
    });
    // NYC first, then metros, then NJ (slow).
    const nj = new Set(Object.keys(NJ_DCA_SOURCES));
    const ordered = [
      ...unique.filter((c) => c === "nyc"),
      ...unique.filter((c) => c !== "nyc" && !nj.has(c)),
      ...unique.filter((c) => nj.has(c)),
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
