/**
 * Westchester County — NY SLA signals + NYS commercial parcel filter.
 */

import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchNySlaSignals } from "./business-signals";
import { replaceProjects } from "@/lib/db/store";
import { recordCitySync } from "@/lib/map/sync-status";

export class WestchesterSource implements DataSource {
  meta = {
    id: "westchester" as const,
    name: "Westchester County",
    county: "Westchester County",
    state: "NY",
    status: "live" as const,
    description:
      "NY SLA new-business signals kept on commercial NYS tax parcels. Not building permits.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const started = Date.now();
    try {
      const { projects, stats } = await fetchNySlaSignals("westchester", {
        limit: 800,
        months: 24,
      });
      const durationMs = Date.now() - started;
      if (projects.length === 0) {
        console.warn(
          `WARN: NOT replacing westchester: 0 rows (fetched=${stats.fetched} parcelDropped=${stats.parcelDropped})`,
        );
        await recordCitySync("westchester", {
          ok: false,
          count: 0,
          error: "0 projects after filters",
          fetched: stats.fetched,
          geocoded: stats.geocoded,
          geocodeMiss: stats.geocodeMiss,
          parcelKept: stats.parcelKept,
          parcelDropped: stats.parcelDropped,
          durationMs,
          reason: "zero_after_filters",
        });
        return [];
      }
      await replaceProjects(projects, [], { cities: ["westchester"] });
      await recordCitySync("westchester", {
        ok: true,
        count: projects.length,
        error: null,
        fetched: stats.fetched,
        geocoded: stats.geocoded,
        geocodeMiss: stats.geocodeMiss,
        parcelKept: stats.parcelKept,
        parcelDropped: stats.parcelDropped,
        durationMs,
        matchRate:
          stats.parcelKept + stats.parcelDropped > 0
            ? stats.parcelKept / (stats.parcelKept + stats.parcelDropped)
            : null,
      });
      console.log(
        `[westchester] kept=${stats.kept} parcelKept=${stats.parcelKept} dropped=${stats.parcelDropped} stale=${stats.staleDropped} histogram=${JSON.stringify(stats.scoreHistogram)} ${durationMs}ms`,
      );
      return projects;
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      await recordCitySync("westchester", {
        ok: false,
        count: 0,
        error,
        durationMs: Date.now() - started,
      });
      throw err;
    }
  }
}

export const westchesterSource = new WestchesterSource();
