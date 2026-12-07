/**
 * Nassau County (Long Island) — new-business signals from NY SLA licenses.
 * Town Accela/Citizen Access portals are not scraped (see docs/tristate-portals.md).
 * NYS public tax-parcel extract currently has 0 Nassau rows — commercial gate
 * uses licence class + classifyUse instead of parcel join.
 */

import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchNySlaSignals } from "./business-signals";
import { replaceProjects } from "@/lib/db/store";

export class NassauSource implements DataSource {
  meta = {
    id: "nassau" as const,
    name: "Nassau County (Long Island)",
    county: "Nassau County",
    state: "NY",
    status: "live" as const,
    description:
      "New-business signals from NY State Liquor Authority licenses (last 12 months). Not building permits — town portals are Accela/HTML.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const { projects, stats } = await fetchNySlaSignals("nassau", {
      limit: 800,
      months: 12,
    });
    console.log(
      `[nassau] sla signals fetched=${stats.fetched} kept=${stats.kept} geocoded=${stats.geocoded} miss=${stats.geocodeMiss}`,
    );
    if (projects.length > 0) {
      await replaceProjects(projects, [], { cities: ["nassau"] });
    }
    return projects;
  }
}

export const nassauSource = new NassauSource();
