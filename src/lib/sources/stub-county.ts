import type { Project, CityCode } from "@/lib/db/types";
import type {
  DataSource,
  DataSourceFetchOptions,
  SourceRegionId,
} from "./types";

type StubOpts = {
  id: SourceRegionId & CityCode;
  name: string;
  county: string;
  state: string;
  description: string;
};

/** Waitlist county adapter — always returns []. Never invents permits. */
export function createStubCountySource(opts: StubOpts): DataSource {
  return {
    meta: {
      id: opts.id,
      name: opts.name,
      county: opts.county,
      state: opts.state,
      status: "coming_soon",
      description: opts.description,
    },
    async fetchProjects(_opts?: DataSourceFetchOptions): Promise<Project[]> {
      return [];
    },
  };
}
