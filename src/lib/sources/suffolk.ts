import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";

/**
 * Suffolk County — stub.
 * TODO: No unified open-data permit feed; do not fabricate fake permit data.
 */
export class SuffolkSource implements DataSource {
  meta = {
    id: "suffolk" as const,
    name: "Suffolk",
    county: "Suffolk County",
    state: "NY",
    status: "coming_soon" as const,
    description:
      "Coming soon — no confirmed open permit feed with addresses.",
  };

  async fetchProjects(_opts?: DataSourceFetchOptions): Promise<Project[]> {
    return [];
  }
}

export const suffolkSource = new SuffolkSource();
