import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";

/**
 * Bergen County (NJ) — waitlist stub.
 *
 * Research: NJ DCA Socrata dataset w9se-dmra is machine-readable but has
 * municipality / block / lot only — no street address or coordinates.
 * Without addresses we cannot Census-geocode or place pins. Do not fabricate.
 */
export class BergenSource implements DataSource {
  meta = {
    id: "bergen" as const,
    name: "Bergen",
    county: "Bergen County",
    state: "NJ",
    status: "coming_soon" as const,
    description:
      "Coming soon — NJ DCA permits lack street addresses (block/lot only).",
  };

  async fetchProjects(_opts?: DataSourceFetchOptions): Promise<Project[]> {
    return [];
  }
}

export const bergenSource = new BergenSource();
