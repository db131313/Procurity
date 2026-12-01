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
 * NJ DCA Socrata sample confirmed: block/lot only, no street address or lat/lng.
 */
export const TRISTATE_FEED_FINDINGS: TristateFeedFinding[] = [
  {
    area: "Bergen County (via NJ DCA)",
    state: "NJ",
    feedUrl: "https://data.nj.gov/resource/w9se-dmra.json",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Socrata w9se-dmra returns muniname/county/block/lot/permitno/constcost — no street address or coordinates. Census geocoder cannot place rows.",
    decision: "waitlist",
  },
  {
    area: "NJ statewide (DCA Construction Reporter XLS)",
    state: "NJ",
    feedUrl: "https://www.nj.gov/dca/codes/reporter/building_permits.shtml",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Monthly/yearly XLS are municipality aggregates or big-permit tables without geocodable street addresses for mapping.",
    decision: "waitlist",
  },
  {
    area: "Hackensack / Paramus / Fort Lee / Teaneck / Englewood Cliffs",
    state: "NJ",
    feedUrl: null,
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "No confirmed public Socrata/ArcGIS/CSV building-permit feed with addresses found for these towns.",
    decision: "waitlist",
  },
  {
    area: "Westchester County",
    state: "NY",
    feedUrl: "https://gis.westchestercountyny.gov/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "GeoHub/GIS present (parcels, boundaries). No county building-permit open dataset identified.",
    decision: "waitlist",
  },
  {
    area: "Nassau County",
    state: "NY",
    feedUrl: "https://datamgmt.nassaucountyny.gov/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "Socrata catalog domain exists; permit query returned zero building-permit datasets. Town portals (Hempstead, Oyster Bay) are HTML/application portals, not open JSON.",
    decision: "waitlist",
  },
  {
    area: "Suffolk County",
    state: "NY",
    feedUrl: "https://gis.suffolkcountyny.gov/",
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote:
      "County GIS building points exist; not a documented commercial building-permit feed with job addresses for our adapter.",
    decision: "waitlist",
  },
  {
    area: "Rockland / Putnam / Orange",
    state: "NY",
    feedUrl: null,
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote: "No open permit feed with addresses confirmed.",
    decision: "waitlist",
  },
  {
    area: "Fairfield County (Stamford / Norwalk / Bridgeport)",
    state: "CT",
    feedUrl: null,
    hasAddresses: false,
    hasCoordinates: false,
    sampleNote: "No open permit feed with addresses confirmed in this pass.",
    decision: "waitlist",
  },
];

export function allTristateWaitlisted(): boolean {
  return TRISTATE_FEED_FINDINGS.every((f) => f.decision === "waitlist");
}
