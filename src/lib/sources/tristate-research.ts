/**
 * Feed research for NY / NJ / CT metro expansion (honesty table).
 * No fabricated permits — live only when address + coordinates exist.
 */

export type TristateFeedFinding = {
  area: string;
  state: string;
  feedUrl: string | null;
  hasAddresses: boolean;
  hasCoordinates: boolean;
  sampleNote: string;
  decision: "live" | "waitlist";
};

/**
 * Documented findings from open-data checks (Nov 2026).
 * NJ DCA + statewide parcel join ships live counties; NY/CT towns stay waitlisted
 * until a per-permit feed with address/coords under 6 months old is confirmed.
 */
export const TRISTATE_FEED_FINDINGS: TristateFeedFinding[] = [
  {
    area: "Bergen / Hudson / Essex / Passaic / Union / Middlesex / Morris / Monmouth / Somerset (NJ DCA + parcels)",
    state: "NJ",
    feedUrl: "https://data.nj.gov/resource/w9se-dmra.json",
    hasAddresses: true,
    hasCoordinates: true,
    sampleNote:
      "DCA w9se-dmra has block/lot only; joined to maps.nj.gov Framework/Cadastral/MapServer/0 via PCL_MUN+PCLBLOCK+PCLLOT (normalize leading zeros / lot qualifiers). Parcel PROP_LOC/ST_ADDRESS + ring centroid. Bergen commercial sample match rate ~90%. Cache in SyncMeta.meta.njParcels / data/nj-parcel-cache.json.",
    decision: "live",
  },
  {
    area: "NJ statewide (DCA Construction Reporter XLS)",
    state: "NJ",
    feedUrl: "https://www.nj.gov/dca/codes/reporter/building_permits.shtml",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Monthly/yearly XLS are municipality aggregates — not used for pins (Socrata + parcels used instead).",
    decision: "waitlist",
  },
  {
    area: "Westchester County",
    state: "NY",
    feedUrl: "https://gis.westchestercountyny.gov/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "GeoHub/GIS present (parcels, boundaries). No county building-permit open dataset with fresh job addresses identified.",
    decision: "waitlist",
  },
  {
    area: "Yonkers / White Plains / New Rochelle / Mount Vernon",
    state: "NY",
    feedUrl: null,
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "ArcGIS Hub + api.us.socrata.com catalog searched (Dec 2026). Hits were unrelated cities (Austin/Chicago/NYC DOB) or stale Albany 2009–2013 — no local per-permit feed with address/coords.",
    decision: "waitlist",
  },
  {
    area: "Nassau County / Hempstead",
    state: "NY",
    feedUrl: "https://datamgmt.nassaucountyny.gov/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Socrata domain exists; catalog has no building-permit dataset. Town portals are HTML/application flows, not open JSON.",
    decision: "waitlist",
  },
  {
    area: "Suffolk County / Huntington / Babylon / Islip",
    state: "NY",
    feedUrl: "https://gis.suffolkcountyny.gov/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "County GIS present; open-data search returned budget tables / non-permit datasets only — no commercial building-permit feed with job addresses.",
    decision: "waitlist",
  },
  {
    area: "Rockland / Putnam / Orange",
    state: "NY",
    feedUrl: null,
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Hub/Socrata discovery: no local building-permit open dataset; only unrelated county feeds.",
    decision: "waitlist",
  },
  {
    area: "Fairfield County (Stamford / Norwalk / Bridgeport / Danbury)",
    state: "CT",
    feedUrl: "https://data.ct.gov/resource/stm9-38x4.json",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "data.ct.gov has town-level annual housing permit aggregates (stm9-38x4) and DECD construction report — not per-permit address/coords. No city feed accepted.",
    decision: "waitlist",
  },
];

export function allTristateWaitlisted(): boolean {
  return TRISTATE_FEED_FINDINGS.every((f) => f.decision === "waitlist");
}

export function liveTristateFindings(): TristateFeedFinding[] {
  return TRISTATE_FEED_FINDINGS.filter((f) => f.decision === "live");
}
