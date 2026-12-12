/**
 * Stamford, CT — CT liquor-permit new-business signals (gwv2-eswx verified live).
 * Building permits remain on the Stamford portal (not scraped).
 */

import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchCtLiquorSignals } from "./business-signals";
import { replaceProjects } from "@/lib/db/store";
import { recordCitySync } from "@/lib/map/sync-status";

export class FairfieldCtSource implements DataSource {
  meta = {
    id: "fairfield_ct" as const,
    name: "Stamford (Fairfield County)",
    county: "Fairfield County",
    state: "CT",
    status: "live" as const,
    description:
      "CT ACTIVE liquor permits in Stamford (Census-geocoded). Not building permits.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const started = Date.now();
    try {
      const { projects, stats } = await fetchCtLiquorSignals({
        city: "Stamford",
        limit: 500,
      });
      const durationMs = Date.now() - started;
      if (projects.length === 0) {
        console.warn(
          `WARN: NOT replacing fairfield_ct: 0 rows (fetched=${stats.fetched} geocodeMiss=${stats.geocodeMiss})`,
        );
        await recordCitySync("fairfield_ct", {
          ok: false,
          count: 0,
          error: "0 projects after filters",
          fetched: stats.fetched,
          geocoded: stats.geocoded,
          geocodeMiss: stats.geocodeMiss,
          durationMs,
          reason: "zero_after_filters",
        });
        return [];
      }
      await replaceProjects(projects, [], { cities: ["fairfield_ct"] });
      await recordCitySync("fairfield_ct", {
        ok: true,
        count: projects.length,
        error: null,
        fetched: stats.fetched,
        geocoded: stats.geocoded,
        geocodeMiss: stats.geocodeMiss,
        durationMs,
      });
      console.log(
        `[fairfield_ct] kept=${stats.kept} geocoded=${stats.geocoded} miss=${stats.geocodeMiss} stale=${stats.staleDropped} histogram=${JSON.stringify(stats.scoreHistogram)} ${durationMs}ms`,
      );
      return projects;
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      await recordCitySync("fairfield_ct", {
        ok: false,
        count: 0,
        error,
        durationMs: Date.now() - started,
      });
      throw err;
    }
  }
}

export const fairfieldCtSource = new FairfieldCtSource();
