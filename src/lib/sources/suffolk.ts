/**
 * Suffolk County (Long Island) — NY SLA new-business signals + NYS parcel filter.
 */

import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchNySlaSignals } from "./business-signals";
import { replaceProjects } from "@/lib/db/store";

export class SuffolkSource implements DataSource {
  meta = {
    id: "suffolk" as const,
    name: "Suffolk County (Long Island)",
    county: "Suffolk County",
    state: "NY",
    status: "live" as const,
    description:
      "New-business signals from NY SLA licenses, kept only on commercial NYS tax parcels. Not building permits.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const { projects, stats } = await fetchNySlaSignals("suffolk", {
      limit: 800,
      months: 12,
    });
    console.log(
      `[suffolk] sla signals fetched=${stats.fetched} kept=${stats.kept} parcelKept=${stats.parcelKept} parcelDropped=${stats.parcelDropped}`,
    );
    if (projects.length > 0) {
      await replaceProjects(projects, [], { cities: ["suffolk"] });
    }
    return projects;
  }
}

export const suffolkSource = new SuffolkSource();
