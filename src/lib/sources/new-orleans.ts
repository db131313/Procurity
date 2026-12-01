import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchSocrataRows, mapNewOrleansRow } from "@/lib/cities/fetch";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";
import { isCommercialProject } from "@/lib/marketing/commercial";

/**
 * New Orleans permits — data.nola.gov rcm3-fn58
 */
export class NewOrleansSource implements DataSource {
  meta = {
    id: "new_orleans" as const,
    name: "New Orleans",
    county: "Orleans Parish",
    state: "LA",
    status: "live" as const,
    description:
      "Live New Orleans building permits (rcm3-fn58) with location_1 coordinates.",
  };

  resourceUrl() {
    return (
      process.env.CITY_NEW_ORLEANS_SOCRATA_URL?.trim() ||
      "https://data.nola.gov/resource/rcm3-fn58.json"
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
        $order: "issuedate DESC",
        $where: `location_1 IS NOT NULL AND issuedate >= '${since}'`,
      },
      { limit: 1000 },
    );
    const permits = rows
      .map(mapNewOrleansRow)
      .filter((p): p is NonNullable<typeof p> => p != null)
      .filter((p) =>
        isCommercialProject(p.occupancy, p.buildingType, p.permitType),
      );
    const { projects } = buildScoredProjects("new_orleans", permits);
    await replaceProjects(projects, [], { cities: ["new_orleans"] });
    return projects;
  }
}

export const newOrleansSource = new NewOrleansSource();
