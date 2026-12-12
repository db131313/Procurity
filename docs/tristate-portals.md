# Tri-state town permit portals (no scrape)

Building permits in Nassau, Suffolk, Westchester and Stamford are issued by
individual towns/cities, mostly behind Accela / Citizen Access / OpenGov.
We do **not** scrape those portals. Request an export or API from the town clerk.

| Area | Portal | Notes / terms |
|---|---|---|
| Town of Hempstead (Nassau) | https://hempsteadny.gov/ | HTML / application portal |
| Town of North Hempstead | https://www.northhempsteadny.gov/ | No open JSON feed found |
| Town of Oyster Bay | https://oysterbaytown.com/buildingportal | Building Division portal |
| City of Glen Cove | https://glencove.civicplus.com/ | CivicPlus site |
| City of Long Beach | https://www.longbeachny.gov/ | City site |
| Town of Babylon (Suffolk) | https://www.townofbabylon.com/ | Town site |
| Town of Brookhaven | https://www.brookhavenny.gov/ | Town site |
| Town of Huntington | https://www.huntingtonny.gov/ | Town site |
| Town of Islip | https://www.islipny.gov/ | Town site |
| Town of Smithtown | https://www.smithtownny.gov/ | Town site |
| Town of Riverhead | https://www.townofriverheadny.gov/ | Town site |
| Town of Southampton | https://www.southamptontownny.gov/ | Town site |
| Town of East Hampton | https://ehamptonny.gov/ | Town site |
| City of Yonkers | https://www.yonkersny.gov/ | Accela-style; do not scrape |
| City of White Plains | https://www.cityofwhiteplains.com/ | No open permit JSON |
| City of New Rochelle | https://www.newrochelleny.com/ | No open permit JSON |
| City of Mount Vernon | https://www.cmvny.com/ | No open permit JSON |
| City of Stamford | https://www.stamfordct.gov/ | No per-permit open feed |
| Hartford CT (bonus candidate) | https://gis1.hartford.gov/Html5Viewer/index.html?viewer=BuildingPermitViewer | Feature service behind ArcGIS utility proxy — unauthenticated query fails / times out. Waitlist. |
| CT eLicense liquor rosters | https://www.elicense.ct.gov/ | Official CT liquor permit exports (not open API). We use the open `gwv2-eswx` ACTIVE liquor table on data.ct.gov instead. |

## What we ship instead

- **Nassau / Suffolk / Westchester:** NY State Liquor Authority active licenses (`9s3h-dpkz`) as **new-business signals** (last **24 months** `originalissuedate`). **New-licence test:** middle segment of `licensepermitid` is the application year (`0081-26-162344` → 2026); keep only when `idYear === issueYear` (or `issueYear - 1` if issued Jan–Feb). Drop renewals, Temporary / Manufacturer's Temporary / Special event / Additional Bar, wholesale/warehouse/storage, and rows with `parentlicenseid`. Collapse multiple licences at one address (newest kept). Suffolk & Westchester also filter to commercial NYS tax parcels (PROP_CLASS 4xx–8xx, nearest within 30 m). Nassau is missing from the public NYS parcel extract — commercial licence-class gate + `classifyUse` only.
- **Stamford:** CT ACTIVE liquor permits (`gwv2-eswx`), Census-geocoded, **one pin per address**. Credential prefixes **kept:** `LIR`/`LRW`/`LRC` (restaurant), `LCA`/`LCW` (cafe), `LIP`/`LIW` (package/wine), `LGB` (grocery beer), `LIC`/`LPC` (club), `LIH` (hotel), `LTH` (theatre), `LCR` (brewery taproom). **Dropped:** `LCT` (caterer), `LMB`/`LMS` (manufacturer), `LWG`, future `effective_date` (renewal terms), PO Box / residential unit strings. Recency still ≤180 days via signal scoring.
- Areas flip from "Coming soon" to served only after ≥10 commercial rows are in the DB.
- Signals are never labeled as building permits in the UI copy or `jobType`.
