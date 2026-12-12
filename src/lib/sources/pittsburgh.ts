import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { mapPittsburghRow } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";
import type { SocrataRow } from "./socrata-generic";

/**
 * Pittsburgh PA — PLI Permits via WPRDC CKAN datastore_search_sql.
 * Resource: f4d1177a-f597-4c32-8cbf-7885f56253f6
 */
const RESOURCE_ID = "f4d1177a-f597-4c32-8cbf-7885f56253f6";
const CKAN = "https://data.wprdc.org/api/3/action/datastore_search_sql";

async function fetchPittsburghRows(days: number, limit: number): Promise<SocrataRow[]> {
  const since = new Date(Date.now() - days * 86400000)
    .toISOString()
    .slice(0, 10);
  const sql = `
    SELECT * FROM "${RESOURCE_ID}"
    WHERE (permit_type = 'BUILDING' OR permit_type = 'Building & Development Application')
      AND commercial_or_residential = 'Commercial'
      AND latitude IS NOT NULL
      AND issue_date >= '${since}'
    ORDER BY issue_date DESC
    LIMIT ${limit}
  `.replace(/\s+/g, " ").trim();
  const url = `${CKAN}?sql=${encodeURIComponent(sql)}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 0 },
  });
  if (!res.ok) {
    throw new Error(`[pittsburgh-wprdc] ${res.status} ${await res.text().catch(() => "")}`);
  }
  const body = (await res.json()) as {
    success?: boolean;
    result?: { records?: SocrataRow[] };
    error?: { message?: string };
  };
  if (!body.success) {
    throw new Error(
      `[pittsburgh-wprdc] ${body.error?.message || "CKAN query failed"}`,
    );
  }
  return body.result?.records ?? [];
}

export class PittsburghSource implements DataSource {
  meta = {
    id: "pittsburgh" as const,
    name: "Pittsburgh",
    county: "Allegheny County",
    state: "PA",
    status: "live" as const,
    description:
      "Pittsburgh PLI building permits (WPRDC CKAN) — commercial BUILDING rows only.",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 365;
    const rows = await fetchPittsburghRows(days, 1200);
    if (!rows.length) {
      throw new Error("Pittsburgh WPRDC returned 0 commercial BUILDING permits");
    }
    const permits = rows
      .map(mapPittsburghRow)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("pittsburgh", permits);
    await replaceProjects(projects, [], { cities: ["pittsburgh"] });
    return projects;
  }
}

export const pittsburghSource = new PittsburghSource();
