# City open-data sources (East Coast / Southeast expansion)

Verified December 2026. Licence/terms noted per feed. Adapters live under `src/lib/sources/`.

| City code | Dataset | URL | Licence / terms | Refresh | Field mapping highlights |
| --- | --- | --- | --- | --- | --- |
| `washington_dc` | Open Data DC DCRA Building Permits 2025/2026 | `maps2.dcgis.dc.gov/.../FEEDS/DCRA/FeatureServer/17` + `/18` | CC BY 4.0 (Open Data DC) | Yearly layers; ETL nightly | `PERMIT_ID`, `ISSUE_DATE`, `FULL_ADDRESS`, `LATITUDE`/`LONGITUDE`, `PERMIT_TYPE_NAME`, `DESC_OF_WORK`, `ZONING` → occupancy |
| `baltimore` | DHCD Housing and Building Permits 2019–Present | `baltegis.baltimorecity.gov/.../DHCD_Open_Baltimore_Datasets/FeatureServer/3` | Open Baltimore | Continuous | `CaseNumber`, `IssuedDate`, `Address`, `ExistingUse`/`ProposedUse`, `Cost` |
| `durham` | Active Building Permits | `services2.arcgis.com/G5vR3cOjh6g2Ed8E/.../Permits/FeatureServer/13` | City of Durham GIS | Continuous | `Permit_ID`, `SiteAdd`, geometry, `P_Type`, `P_Descript`, `P_Status` (occupancy inferred from description) |
| `raleigh` | Building Permits Issued Past 180 Days | `services.arcgis.com/v400IkDOw1ad7Yad/.../Building_Permits_Issued_Past_180_Days/FeatureServer/0` | City of Raleigh | Continuous | `permitnum`, `issueddate`, `permitclassmapped=Non-Residential`, `latitude_perm`/`longitude_perm`, `estprojectcost` |
| `charlotte` | Land Dev Commercial Projects | `gis.charlottenc.gov/.../PLN/LandDevCommercialProjects/MapServer/0` | City of Charlotte GIS | Continuous | `ProjectNumber`, `Address`, `ProjectType`, `OpenDate`, polygon → centroid. **Not** Mecklenburg Accela (secondary redistribution restricted). |
| `nashville` | Building Permits Issued | `services2.arcgis.com/HdTo6HJqh92wn4D8/.../Building_Permits_Issued_2/FeatureServer/0` | Metro Nashville | Continuous | `Permit__`, `Date_Issued`, `Address`, `Lat`/`Lon`, `Permit_Type_Description`, `Const_Cost` |
| `orlando` | Permit Applications | `data.cityoforlando.net/resource/ryhf-m453` | City of Orlando Socrata | Continuous (always date+type filter) | `application_type=Building Permit`, `plan_review_type=Commercial`, `issue_permit_date`; `geocoded_column` sparse → Census geocode; keep literal `$limit`/`$where` (Akamai 403s `%24`); curl fallback if undici fails |
| `tampa` | Hillsborough Issued Permits | `maps.hillsboroughcounty.org/.../ResidentialCommericalIssuedPermitsCertOccMapService/MapServer/0` | Hillsborough EGIS | Weekly (Issued field sparse; server date filters return 0) | `PERMIT_TYPE=Commercial`, client-side Issued window when present |
| `memphis` | DPD Building Permits | `services2.arcgis.com/saWmpKJIUAjyyNVc/.../DPD_Building_Permits/FeatureServer/0` | City of Memphis | Continuous | `Record_ID`, `Issued_Date`, `Sub_Type` (`COM`/`Commercial`), `Valuation`, lat/lng |
| `pittsburgh` | PLI Permits (WPRDC CKAN) | resource `f4d1177a-f597-4c32-8cbf-7885f56253f6` | WPRDC / City of Pittsburgh | Continuous | `permit_type`, `commercial_or_residential=Commercial`, `issue_date`, lat/lng, `total_project_value` |

## Substitutions

| Requested | Outcome | Why |
| --- | --- | --- |
| Atlanta, GA | **Durham, NC** | No verified City of Atlanta public FeatureServer/Socrata building-permit API. Louisville Metro commercial layer was also stale (newest ~2019). |
| Fort Lauderdale, FL | **Memphis, TN** | `gis.fortlauderdale.gov/.../BuildingPermits/MapServer` returned “Service not started”. |
| Charlotte Meck Accela | **Skipped** | Secondary redistribution restricted; city LandDev commercial layer used instead. |

## Live threshold

New cities are in `EAST_DYNAMIC_CITY_CODES` and flip live only at **≥25** commercial rows. Signal metros stay at ≥10.
