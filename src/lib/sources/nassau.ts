/**
 * Nassau County (Long Island) — NY SLA new-business signals.
 * Town Accela portals are not scraped. No NYS parcel coverage for Nassau —
 * commercial licence-class gate only (see isNassauCommercialLicense).
 */

import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchNySlaSignals } from "./business-signals";
import { replaceProjects } from "@/lib/db/store";
import { recordCitySync } from "@/lib/map/sync-status";

export class NassauSource implements DataSource {
  meta = {
    id: "nassau" as const,
    name: "Nassau County (Long Island)",
    county: "Nassau County",
    state: "NY",
    status: "live" as const,
    description:
      "New-business signals from NY SLA licenses (commercial licence types). Not building permits.",
  };

  async fetchProjects(_opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    const started = Date.now();
    try {
      const { projects, stats } = await fetchNySlaSignals("nassau", {
        limit: 800,
        months: 24,
      });
      const durationMs = Date.now() - started;
      if (projects.length === 0) {
        console.warn(
          `WARN: NOT replacing nassau: 0 rows (fetched=${stats.fetched} geocodeMiss=${stats.geocodeMiss} classifyDropped=${stats.classifyDropped})`,
        );
        await recordCitySync("nassau", {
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
      await replaceProjects(projects, [], { cities: ["nassau"] });
      await recordCitySync("nassau", {
        ok: true,
        count: projects.length,
        error: null,
        fetched: stats.fetched,
        geocoded: stats.geocoded,
        geocodeMiss: stats.geocodeMiss,
        parcelKept: stats.parcelKept,
        parcelDropped: stats.parcelDropped,
        durationMs,
      });
      console.log(
        `[nassau] sla signals fetched=${stats.fetched} kept=${stats.kept} stale=${stats.staleDropped} histogram=${JSON.stringify(stats.scoreHistogram)} ${durationMs}ms`,
      );
      return projects;
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      await recordCitySync("nassau", {
        ok: false,
        count: 0,
        error,
        durationMs: Date.now() - started,
      });
      throw err;
    }
  }
}

export const nassauSource = new NassauSource();
