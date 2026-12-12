import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import {
  arcGisDateLiteral,
  fetchArcGisFeatures,
} from "@/lib/cities/fetch";
import { mapBaltimoreFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Baltimore — Housing and Building Permits 2019–Present (DHCD Open Baltimore).
 * https://baltegis.baltimorecity.gov/.../DHCD_Open_Baltimore_Datasets/FeatureServer/3
 */
const LAYER =
  "https://baltegis.baltimorecity.gov/mapping/rest/services/Housing/DHCD_Open_Baltimore_Datasets/FeatureServer/3";

export class BaltimoreSource implements DataSource {
  meta = {
    id: "baltimore" as const,
    name: "Baltimore",
    county: "Baltimore City",
    state: "MD",
    status: "live" as const,
    description:
      "Baltimore DHCD housing/building permits (ExistingUse/ProposedUse commercial gate).",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const days = opts.days ?? 365;
    const since = arcGisDateLiteral(days);
    const features = await fetchArcGisFeatures(
      LAYER,
      {
        where: `(ExistingUse = 'Commercial' OR ProposedUse = 'Commercial' OR ExistingUse LIKE '%Commercial%' OR ProposedUse LIKE '%Commercial%' OR ExistingUse LIKE '%Office%' OR ProposedUse LIKE '%Retail%' OR ExistingUse LIKE '%Mixed%') AND IssuedDate >= ${since}`,
        orderByFields: "IssuedDate DESC",
      },
      { limit: 1200, pageSize: 1000, throwOnError: true },
    );
    if (!features.length) {
      throw new Error("Baltimore DHCD returned 0 commercial permits in window");
    }
    const permits = features
      .map(mapBaltimoreFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("baltimore", permits);
    await replaceProjects(projects, [], { cities: ["baltimore"] });
    return projects;
  }
}

export const baltimoreSource = new BaltimoreSource();
