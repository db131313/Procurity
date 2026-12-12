import type { Project } from "@/lib/db/types";

export type SourceRegionId =
  | "nyc"
  | "westchester"
  | "nassau"
  | "suffolk"
  | "bergen"
  | "hudson"
  | "essex_nj"
  | "passaic"
  | "union_nj"
  | "middlesex_nj"
  | "morris"
  | "monmouth"
  | "somerset"
  | "rockland"
  | "putnam"
  | "orange_ny"
  | "fairfield_ct"
  | "chicago"
  | "los_angeles"
  | "san_francisco"
  | "seattle"
  | "fort_worth"
  | "miami_dade"
  | "miami"
  | "boston"
  | "philadelphia"
  | "austin"
  | "vancouver"
  | "new_orleans"
  | "portland"
  | "washington_dc"
  | "baltimore"
  | "durham"
  | "raleigh"
  | "charlotte"
  | "nashville"
  | "orlando"
  | "tampa"
  | "memphis"
  | "pittsburgh";

export type SourceCoverageStatus = "live" | "limited" | "coming_soon";

export type DataSourceMeta = {
  id: SourceRegionId;
  name: string;
  county: string;
  state: string;
  status: SourceCoverageStatus;
  description: string;
};

export type DataSourceFetchOptions = {
  days?: number;
};

/**
 * Multi-region permit / filing adapter.
 * NYC is live; suburban counties are stubs until open-data feeds exist.
 */
export interface DataSource {
  meta: DataSourceMeta;
  /** Fetch normalized projects for this region. Stubs return []. */
  fetchProjects(opts?: DataSourceFetchOptions): Promise<Project[]>;
}
