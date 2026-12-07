/**
 * Long Island / Westchester / Rockland / Putnam / Orange / CT town feed discovery
 * (catalog APIs, Dec 2026). No Accela/OpenGov scraping.
 */

export type SuburbDiscoveryRow = {
  town: string;
  state: string;
  url: string | null;
  verdict: "live" | "waitlist";
  note: string;
};

export const SUBURB_FEED_DISCOVERY: SuburbDiscoveryRow[] = [
  {
    town: "Yonkers",
    state: "NY",
    url: "https://www.yonkersny.gov/",
    verdict: "waitlist",
    note: "No Socrata/Hub per-permit feed; city uses Accela-style portal (do not scrape).",
  },
  {
    town: "White Plains",
    state: "NY",
    url: "https://www.cityofwhiteplains.com/",
    verdict: "waitlist",
    note: "Catalog hits were unrelated (fuel prices). No local building-permit open dataset.",
  },
  {
    town: "New Rochelle",
    state: "NY",
    url: "https://www.newrochelleny.com/",
    verdict: "waitlist",
    note: "Only NYS government building energy tables — not construction permits.",
  },
  {
    town: "Mount Vernon",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No local per-permit open dataset; Albany 2009–2013 archive only.",
  },
  {
    town: "Hempstead",
    state: "NY",
    url: "https://hempsteadny.gov/",
    verdict: "waitlist",
    note: "Town portal is application/HTML; no open JSON with address/coords.",
  },
  {
    town: "North Hempstead",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No local building-permit open dataset in Socrata/Hub catalogs.",
  },
  {
    town: "Oyster Bay",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No local building-permit open dataset in Socrata/Hub catalogs.",
  },
  {
    town: "Huntington",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No local building-permit open dataset in Socrata/Hub catalogs.",
  },
  {
    town: "Babylon",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No local building-permit open dataset in Socrata/Hub catalogs.",
  },
  {
    town: "Islip",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No local building-permit open dataset in Socrata/Hub catalogs.",
  },
  {
    town: "Brookhaven",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No local building-permit open dataset in Socrata/Hub catalogs.",
  },
  {
    town: "Stamford",
    state: "CT",
    url: "https://data.ct.gov/resource/gwv2-eswx.json",
    verdict: "live",
    note: "No city building-permit feed. Shipping CT ACTIVE liquor permits as new-business signals (Census geocode).",
  },
  {
    town: "Norwalk",
    state: "CT",
    url: null,
    verdict: "waitlist",
    note: "No city per-permit feed with address/coords under 6 months.",
  },
  {
    town: "Bridgeport",
    state: "CT",
    url: null,
    verdict: "waitlist",
    note: "No city per-permit feed with address/coords under 6 months.",
  },
  {
    town: "Danbury",
    state: "CT",
    url: null,
    verdict: "waitlist",
    note: "No city per-permit feed with address/coords under 6 months.",
  },
  {
    town: "Westchester County",
    state: "NY",
    url: "https://data.ny.gov/resource/9s3h-dpkz.json",
    verdict: "live",
    note: "No county building-permit feed. Shipping NY SLA licenses as signals + commercial NYS parcel filter.",
  },
  {
    town: "Nassau County",
    state: "NY",
    url: "https://data.ny.gov/resource/9s3h-dpkz.json",
    verdict: "live",
    note: "No county building-permit dataset. Shipping NY SLA licenses as signals (parcel extract lacks Nassau).",
  },
  {
    town: "Suffolk County",
    state: "NY",
    url: "https://data.ny.gov/resource/9s3h-dpkz.json",
    verdict: "live",
    note: "No county building-permit feed. Shipping NY SLA licenses as signals + commercial NYS parcel filter.",
  },
  {
    town: "Rockland County",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No open permit feed with addresses confirmed.",
  },
  {
    town: "Putnam County",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No open permit feed with addresses confirmed.",
  },
  {
    town: "Orange County",
    state: "NY",
    url: null,
    verdict: "waitlist",
    note: "No open permit feed with addresses confirmed.",
  },
  {
    town: "Fairfield County",
    state: "CT",
    url: "https://data.ct.gov/resource/stm9-38x4.json",
    verdict: "waitlist",
    note: "data.ct.gov annual housing permit aggregates by town — not per-permit rows.",
  },
];
