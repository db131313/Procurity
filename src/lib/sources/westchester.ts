/**
 * Westchester County — NY SLA new-business signals + NYS parcel filter.
 */

import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchNySlaSignals } from "./business-signals";
import { replaceProjects } from "@/lib/db/store";

export class WestchesterSource implements DataSource {
  meta = {
    id: "westchester" as const,
    name: "Westchester County",
    county: "Westchester County",
    state: "NY",
    status: "live" as const,
    description:
      "New-business signals from NY SLA licenses, kept only on commercial NYS tax parcels. Not building permits.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const { projects, stats } = await fetchNySlaSignals("westchester", {
      limit: 800,
      months: 12,
    });
    console.log(
      `[westchester] sla signals fetched=${stats.fetched} kept=${stats.kept} parcelKept=${stats.parcelKept} parcelDropped=${stats.parcelDropped}`,
    );
    if (projects.length > 0) {
      await replaceProjects(projects, [], { cities: ["westchester"] });
    }
    return projects;
  }
}

export const westchesterSource = new WestchesterSource();
