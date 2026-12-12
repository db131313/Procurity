import type { Project } from "@/lib/db/types";
import type { DataSource, DataSourceFetchOptions } from "./types";
import { fetchArcGisFeatures } from "@/lib/cities/fetch";
import { mapTampaFeature } from "@/lib/cities/east-mappers";
import { buildScoredProjects } from "@/lib/cities/score-permits";
import { replaceProjects } from "@/lib/db/store";

/**
 * Tampa / Hillsborough — Residential and Commercial Issued Permits (commercial only).
 * https://maps.hillsboroughcounty.org/.../ResidentialCommericalIssuedPermitsCertOccMapService/MapServer/0
 */
const LAYER =
  "https://maps.hillsboroughcounty.org/arcgis/rest/services/PermitsPlus/ResidentialCommericalIssuedPermitsCertOccMapService/MapServer/0";

export class TampaSource implements DataSource {
  meta = {
    id: "tampa" as const,
    name: "Tampa",
    county: "Hillsborough County",
    state: "FL",
    status: "live" as const,
    description:
      "Hillsborough County issued commercial building permits (weekly ArcGIS layer).",
  };

  async fetchProjects(opts: DataSourceFetchOptions = {}): Promise<Project[]> {
    // Server-side date filters on this layer return 0 (Issued values are sparse /
    // inconsistent). Pull commercial rows and keep those with Issued in-window
    // when present; otherwise keep geocoded commercial rows and let recency
    // scoring reflect stale issue dates honestly.
    const days = opts.days ?? 365;
    const cutoff = Date.now() - days * 86400000;
    const features = await fetchArcGisFeatures(
      LAYER,
      {
        where: `PERMIT_TYPE = 'Commercial'`,
        orderByFields: "OBJECTID DESC",
      },
      { limit: 1500, pageSize: 1000, throwOnError: true },
    );
    if (!features.length) {
      throw new Error("Hillsborough/Tampa returned 0 commercial permits");
    }
    const recent = features.filter((f) => {
      const t = Number(f.attributes.Issued);
      return Number.isFinite(t) && t >= cutoff;
    });
    const chosen = recent.length >= 25 ? recent : features;
    if (recent.length < 25) {
      console.warn(
        `[tampa] only ${recent.length} commercial rows with Issued in last ${days}d — using ${chosen.length} commercial rows (feed may be stale)`,
      );
    }
    const permits = chosen
      .map(mapTampaFeature)
      .filter((p): p is NonNullable<typeof p> => p != null);
    const { projects } = buildScoredProjects("tampa", permits);
    await replaceProjects(projects, [], { cities: ["tampa"] });
    return projects;
  }
}

export const tampaSource = new TampaSource();
