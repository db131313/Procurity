import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { mapPhiladelphiaCartoRow } from "@/lib/cities/fetch";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";
import type { SocrataRow } from "./socrata-generic";

/**
 * Philadelphia L&I building permits via CARTO SQL API.
 * https://phl.carto.com/api/v2/sql — table `permits`
 */
export class PhiladelphiaSource implements DataSource {
  meta = {
    id: "philadelphia" as const,
    name: "Philadelphia",
    county: "Philadelphia County",
    state: "PA",
    status: "live" as const,
    description:
      "Live Philadelphia L&I permits via CARTO (commercial rows with geometry).",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 90;
    const since = new Date(Date.now() - days * 86400000)
      .toISOString()
      .slice(0, 10);
    const sql = `
SELECT permitnumber, address, permittype, permitdescription, typeofwork,
       approvedscopeofwork, permitissuedate, status, contractorname,
       commercialorresidential,
       ST_Y(the_geom) AS lat, ST_X(the_geom) AS lng
FROM permits
WHERE permitissuedate > '${since}'
  AND the_geom IS NOT NULL
  AND commercialorresidential ILIKE '%comm%'
ORDER BY permitissuedate DESC
LIMIT 1000`.trim();
    const url = `https://phl.carto.com/api/v2/sql?q=${encodeURIComponent(sql)}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 0 },
    });
    if (!res.ok) {
      console.warn("[philadelphia]", res.status);
      return [];
    }
    const body = (await res.json()) as { rows?: SocrataRow[] };
    const permits = (body.rows ?? [])
      .map(mapPhiladelphiaCartoRow)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("philadelphia", permits);
    await replaceProjects(projects, [], { cities: ["philadelphia"] });
    return projects;
  }
}

export const philadelphiaSource = new PhiladelphiaSource();
