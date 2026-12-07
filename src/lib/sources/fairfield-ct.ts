/**
 * Stamford, CT (Fairfield County) — CT liquor-permit new-business signals.
 * Norwalk / Bridgeport / Danbury remain follow-ups (same adapter pattern).
 */

import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchCtLiquorSignals } from "./business-signals";
import { replaceProjects } from "@/lib/db/store";

export class FairfieldCtSource implements DataSource {
  meta = {
    id: "fairfield_ct" as const,
    name: "Stamford (Fairfield County)",
    county: "Fairfield County",
    state: "CT",
    status: "live" as const,
    description:
      "New-business signals from CT ACTIVE liquor permits in Stamford (Census-geocoded). Not building permits.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const { projects, stats } = await fetchCtLiquorSignals({
      city: "Stamford",
      limit: 500,
    });
    console.log(
      `[fairfield_ct/stamford] liquor signals fetched=${stats.fetched} kept=${stats.kept} geocoded=${stats.geocoded} miss=${stats.geocodeMiss}`,
    );
    if (projects.length > 0) {
      await replaceProjects(projects, [], { cities: ["fairfield_ct"] });
    }
    return projects;
  }
}

export const fairfieldCtSource = new FairfieldCtSource();
