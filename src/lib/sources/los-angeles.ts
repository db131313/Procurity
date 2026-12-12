import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchSocrataRows, mapLaRow } from "@/lib/cities/fetch";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Los Angeles Building Permits — live Socrata (LADBS).
 * Primary dataset `pi9x-tg5x` (current issued permits with lat/lon).
 * Legacy `xnhu-aczu` stopped updating ~2023 and is only a fallback.
 */
const PRIMARY_URL = "https://data.lacity.org/resource/pi9x-tg5x.json";
const LEGACY_URL = "https://data.lacity.org/resource/xnhu-aczu.json";

export class LosAngelesSource implements DataSource {
  meta = {
    id: "los_angeles" as const,
    name: "Los Angeles",
    county: "Los Angeles County",
    state: "CA",
    status: "live" as const,
    description: "Live LADBS building permits via Socrata (scored).",
  };

  resourceUrl() {
    return process.env.CITY_LA_SOCRATA_URL?.trim() || PRIMARY_URL;
  }

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 365;
    const since = new Date(Date.now() - days * 86400000)
      .toISOString()
      .slice(0, 10);
    const url = this.resourceUrl();
    // New feed uses lat/lon; legacy used location_1.
    const isLegacy = /xnhu-aczu/i.test(url);
    const geoClause = isLegacy
      ? "location_1 IS NOT NULL"
      : "lat IS NOT NULL AND lon IS NOT NULL";
    let rows = await fetchSocrataRows(
      url,
      {
        $order: "issue_date DESC",
        $where: `${geoClause} AND issue_date >= '${since}' AND permit_sub_type = 'Commercial'`,
      },
      { limit: 1200, throwOnError: true },
    );
    if (rows.length < 25 && !isLegacy) {
      // Fall back to legacy only if primary is empty (should be rare).
      const legacy = await fetchSocrataRows(
        LEGACY_URL,
        {
          $order: "issue_date DESC",
          $where:
            "location_1 IS NOT NULL AND permit_sub_type = 'Commercial'",
        },
        { limit: 800, throwOnError: false },
      );
      if (legacy.length > rows.length) rows = legacy;
    }
    if (!rows.length) {
      throw new Error(
        `Los Angeles returned 0 commercial permits (url=${url}, since=${since})`,
      );
    }
    const permits = rows
      .map(mapLaRow)
      .filter((p): p is NonNullable<typeof p> => p != null);
    if (!permits.length) {
      throw new Error("Los Angeles: rows fetched but none mapped (field mismatch)");
    }
    const { projects } = buildScoredProjects("los_angeles", permits);
    await replaceProjects(projects, [], { cities: ["los_angeles"] });
    return projects;
  }
}

export const losAngelesSource = new LosAngelesSource();
