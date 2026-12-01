import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";

/**
 * Westchester County — stub.
 * TODO: No unified open-data permit feed; do not fabricate fake permit data.
 */
export class WestchesterSource implements DataSource {
  meta = {
    id: "westchester" as const,
    name: "Westchester",
    county: "Westchester County",
    state: "NY",
    status: "coming_soon" as const,
    description:
      "Coming soon — GeoHub has GIS layers, not a permit feed with addresses.",
  };

  async fetchProjects(_opts?: DataSourceFetchOptions): Promise<Project[]> {
    return [];
  }
}

export const westchesterSource = new WestchesterSource();
