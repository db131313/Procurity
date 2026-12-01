import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { mapVancouverRecord } from "@/lib/cities/fetch";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";
import { isCommercialProject } from "@/lib/marketing/commercial";
import type { SocrataRow } from "./socrata-generic";

/**
 * Vancouver BC issued building permits (Opendatasoft).
 * https://opendata.vancouver.ca/explore/dataset/issued-building-permits/
 * Project values are CAD — labelled in description.
 */
export class VancouverSource implements DataSource {
  meta = {
    id: "vancouver" as const,
    name: "Vancouver",
    county: "Metro Vancouver",
    state: "BC",
    status: "live" as const,
    description:
      "Live Vancouver issued building permits (Opendatasoft); costs labelled CAD.",
  };

  apiUrl() {
    return (
      process.env.CITY_VANCOUVER_ODS_URL?.trim() ||
      "https://opendata.vancouver.ca/api/explore/v2.1/catalog/datasets/issued-building-permits/records"
    );
  }

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 90;
    const since = new Date(Date.now() - days * 86400000)
      .toISOString()
      .slice(0, 10);
    const qs = new URLSearchParams({
      limit: "100",
      offset: "0",
      order_by: "issuedate desc",
      where: `issuedate >= date'${since}' AND geo_point_2d IS NOT NULL`,
    });
    const rows: SocrataRow[] = [];
    for (let page = 0; page < 10; page++) {
      qs.set("offset", String(page * 100));
      const res = await fetch(`${this.apiUrl()}?${qs.toString()}`, {
        headers: { Accept: "application/json" },
        next: { revalidate: 0 },
      });
      if (!res.ok) {
        console.warn("[vancouver]", res.status);
        break;
      }
      const body = (await res.json()) as { results?: SocrataRow[] };
      const batch = body.results ?? [];
      rows.push(...batch);
      if (batch.length < 100) break;
    }
    const permits = rows
      .map(mapVancouverRecord)
      .filter((p): p is NonNullable<typeof p> => p != null)
      .filter((p) =>
        isCommercialProject(p.occupancy, p.buildingType, p.permitType),
      );
    const { projects } = buildScoredProjects("vancouver", permits);
    await replaceProjects(projects, [], { cities: ["vancouver"] });
    return projects;
  }
}

export const vancouverSource = new VancouverSource();
