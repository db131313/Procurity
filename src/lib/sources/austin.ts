import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchSocrataRows, mapAustinRow } from "@/lib/cities/fetch";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";
import { isCommercialProject } from "@/lib/marketing/commercial";

/**
 * Austin Issued Construction Permits — live Socrata.
 * https://data.austintexas.gov/resource/3syk-w9eu.json
 */
export class AustinSource implements DataSource {
  meta = {
    id: "austin" as const,
    name: "Austin",
    county: "Travis County",
    state: "TX",
    status: "live" as const,
    description:
      "Live Austin issued construction permits (3syk-w9eu) with phase + Buy Score.",
  };

  resourceUrl() {
    return (
      process.env.CITY_AUSTIN_SOCRATA_URL?.trim() ||
      "https://data.austintexas.gov/resource/3syk-w9eu.json"
    );
  }

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 90;
    const since = new Date(Date.now() - days * 86400000)
      .toISOString()
      .slice(0, 10);
    const rows = await fetchSocrataRows(
      this.resourceUrl(),
      {
        $order: "issue_date DESC",
        // Confirmed live: permit_class_mapped ∈ {Commercial, Residential}
        $where: `latitude IS NOT NULL AND longitude IS NOT NULL AND issue_date >= '${since}' AND permit_class_mapped = 'Commercial'`,
      },
      { limit: 1200 },
    );
    const permits = rows
      .map(mapAustinRow)
      .filter((p): p is NonNullable<typeof p> => p != null)
      .filter((p) =>
        isCommercialProject(p.occupancy, p.buildingType, p.permitType),
      );
    const { projects } = buildScoredProjects("austin", permits);
    await replaceProjects(projects, [], { cities: ["austin"] });
    return projects;
  }
}

export const austinSource = new AustinSource();
