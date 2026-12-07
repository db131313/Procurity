/**
 * Feed research for NY / NJ / CT metro expansion (honesty table).
 * Verified with live requests Dec 2026. No fabricated permits — never scrape Accela.
 */

export type TristateFeedFinding = {
  area: string;
  state: string;
  feedUrl: string | null;
  hasAddresses: boolean;
  hasCoordinates: boolean;
  newestRow?: string | null;
  sampleNote: string;
  /** live = qualifying address-level open feed (permits or signals) in product */
  decision: "live" | "waitlist" | "signals";
};

/**
 * Documented findings from open-data checks (Dec 2026).
 * NJ DCA + parcels remain the only true permit path; NY/CT towns use signals.
 */
export const TRISTATE_FEED_FINDINGS: TristateFeedFinding[] = [
  {
    area: "Bergen / Hudson / Essex / Passaic / Union / Middlesex / Morris / Monmouth / Somerset (NJ DCA + parcels)",
    state: "NJ",
    feedUrl: "https://data.nj.gov/resource/w9se-dmra.json",
    hasAddresses: true,
    hasCoordinates: true,
    sampleNote:
      "DCA w9se-dmra has block/lot only; joined to maps.nj.gov Framework/Cadastral/MapServer/0 via PCL_MUN+PCLBLOCK+PCLLOT. Parcel PROP_LOC + ring centroid.",
    decision: "live",
  },
  {
    area: "Nassau / Suffolk / Westchester — NY SLA Active Licenses (9s3h-dpkz)",
    state: "NY",
    feedUrl: "https://data.ny.gov/resource/9s3h-dpkz.json",
    hasAddresses: true,
    hasCoordinates: true,
    newestRow: "2026-12-05",
    sampleNote:
      "Live: premises address + georeference Point. ~1.6k Nassau / ~2.0k Suffolk / ~1.2k Westchester with coords in last 12 months (originalissuedate). Used as new-business signals, not permits. Suffolk/Westchester filtered to commercial NYS tax parcels (PROP_CLASS 4xx–8xx). Nassau absent from public NYS parcel extract.",
    decision: "signals",
  },
  {
    area: "Stamford CT — Liquor Permits (gwv2-eswx)",
    state: "CT",
    feedUrl: "https://data.ct.gov/resource/gwv2-eswx.json",
    hasAddresses: true,
    hasCoordinates: false,
    newestRow: "2026-12",
    sampleNote:
      "Live ACTIVE Stamford rows (~387) with permit_address. Geocoded via US Census Geocoder (cached). New-business signals only.",
    decision: "signals",
  },
  {
    area: "Hartford CT — Building Permits FeatureServer (bonus)",
    state: "CT",
    feedUrl:
      "https://utility.arcgis.com/usrsvcs/servers/d595ae995fb049d3ac54919ebf24b1ac/rest/services/HartfordOpenDataTables/FeatureServer/0",
    hasAddresses: true,
    hasCoordinates: false,
    sampleNote:
      "Layer metadata lists PROPERTY_ADDRESS / DateIssued / Total_Construction_Cost, but public query returns Unable to complete operation (utility proxy). Viewer: gis1.hartford.gov BuildingPermitViewer. Verdict: waitlist until unauthenticated query works.",
    decision: "waitlist",
  },
  {
    area: "Westchester County permit open data",
    state: "NY",
    feedUrl: "https://gis.westchestergov.com/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "GeoHub/GIS present (parcels, boundaries). No county building-permit open dataset with fresh job addresses. Towns Accela — see docs/tristate-portals.md.",
    decision: "waitlist",
  },
  {
    area: "Open Nassau / Suffolk County Open Data (permits)",
    state: "NY",
    feedUrl: "https://datamgmt.nassaucountyny.gov/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Nassau Socrata domain has no building-permit dataset. Suffolk GIS catalogs budget tables — not per-permit feeds.",
    decision: "waitlist",
  },
  {
    area: "Yonkers / White Plains / New Rochelle / Mount Vernon",
    state: "NY",
    feedUrl: null,
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "No local per-permit open JSON with address/coords under 6 months. Accela/HTML portals — do not scrape.",
    decision: "waitlist",
  },
  {
    area: "Long Island towns (Hempstead, Oyster Bay, Babylon, Brookhaven, Huntington, Islip, …)",
    state: "NY",
    feedUrl: null,
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Town portals are Accela/Citizen Access/HTML. Listed in docs/tristate-portals.md for export requests.",
    decision: "waitlist",
  },
  {
    area: "Fairfield County housing aggregates (stm9-38x4)",
    state: "CT",
    feedUrl: "https://data.ct.gov/resource/stm9-38x4.json",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Town-level annual housing permit aggregates — not per-permit address/coords.",
    decision: "waitlist",
  },
];

export function allTristateWaitlisted(): boolean {
  return TRISTATE_FEED_FINDINGS.every((f) => f.decision === "waitlist");
}

export function liveTristateFindings(): TristateFeedFinding[] {
  return TRISTATE_FEED_FINDINGS.filter(
    (f) => f.decision === "live" || f.decision === "signals",
  );
}
