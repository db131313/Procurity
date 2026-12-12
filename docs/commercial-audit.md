# Signal quality + commercial relevance audit

Generated 2026-12-12 (America/New_York).

## NY SLA / CT signal histograms (after new-licence + drop rules)

Before (PR #113 diagnose, renewals included): Nassau {90+:20, 80-89:53}, Suffolk {90+:15, 80-89:52}, Westchester {90+:12, 80-89:53} — nearly all green/blue.

After (this PR, `--diagnose-signals`, limit 800 / 24mo, new-business test + temp/parent drops + address collapse):

| Area | Fetched | Renewal/temp dropped | Kept | 90+ | 80-89 | 70-79 | 60-69 | 50-59 | &lt;50 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Nassau | 800 | 666 | 123 | 3 | 17 | 25 | 53 | 25 | 0 |
| Suffolk | 800 | 656 | 128 | 0 | 15 | 26 | 55 | 32 | 0 |
| Westchester | 800 | 685 | 89 | 3 | 10 | 18 | 38 | 20 | 0 |
| Stamford CT | 500 | 96 (+113 stale) | 120 | 0 | 13 | 10 | 43 | 54 | 0 |

Stamford credential prefixes (ACTIVE sample): LIR/LRW/LRC restaurant, LCA/LCW cafe, LIP/LIW package, LGB grocery beer, LIC/LPC club, LIH hotel, LTH theatre, LCR brewery taproom. Dropped: LCT caterer, LMB/LMS manufacturer. See `docs/tristate-portals.md`.


### Sample kept (Nassau)

| id | description | issue date | address | score |
| --- | --- | --- | --- | ---: |
| 0340-26-162358 | Restaurant | 2026-12-11 | 34 Audrey Ave | 95 |
| 0071-26-162282 | Grocery Store | 2026-12-10 | 171 Union Ave | 89 |
| 0240-26-162307 | Restaurant | 2026-12-10 | 1902 Hempstead Tpke | 94 |
| 0340-26-162290 | Restaurant | 2026-12-10 | 1636 Old Country Rd | 94 |
| 0082-26-162181 | Drug Store | 2026-12-08 | 1797 Dutch Broadway | 85 |
| 0081-26-161875 | Grocery Store | 2026-12-04 | 130 Wheatley Plz | 86 |
| 0081-26-161674 | Grocery Store | 2026-12-03 | 792 Atlantic Avenue | 85 |
| 0081-26-161555 | Grocery Store | 2026-12-01 | 203 Sunrise Hwy | 84 |
| 0138-26-161535 | Food & Beverage Business | 2026-12-01 | 101 Henry St | 81 |
| 0340-26-161486 | Restaurant | 2026-12-01 | 4338 Austin Blvd | 89 |

### Sample kept (Suffolk)

| id | description | issue date | address | score |
| --- | --- | --- | --- | ---: |
| 0081-26-162375 | Grocery Store | 2026-12-11 | 1643 Islip Ave | 89 |
| 0081-26-162344 | Grocery Store | 2026-12-11 | 1462 Flanders Rd | 89 |
| 0370-26-162288 | Food & Beverage Business | 2026-12-10 | 1241 Middle Country Rd | 87 |
| 0081-26-161931 | Grocery Store | 2026-12-07 | 6305 Route 25a | 87 |
| 0081-26-161902 | Grocery Store | 2026-12-04 | 244 Main St | 86 |
| 0340-26-161430 | Restaurant | 2026-11-30 | 630-5 Mastic Rd | 88 |
| 0340-26-161440 | Restaurant | 2026-11-30 | 13 Eastport Manor Rd | 88 |
| 0081-26-161203 | Grocery Store | 2026-11-25 | 2686 Middle Country Rd | 81 |
| 0340-26-161239 | Restaurant | 2026-11-25 | 508 Larkfield Rd - Store 10 | 86 |
| 0340-26-161254 | Restaurant | 2026-11-25 | 28-30 Wall St | 86 |

### Sample kept (Westchester)

| id | description | issue date | address | score |
| --- | --- | --- | --- | ---: |
| 0081-26-162319 | Grocery Store | 2026-12-10 | 146 Lockwood Ave | 89 |
| 0082-26-162258 | Drug Store | 2026-12-10 | 325 Route 100 | 87 |
| 0340-26-162055 | Restaurant | 2026-12-07 | 91 Mamaroneck Ave | 92 |
| 0340-26-147560 | Restaurant | 2026-12-03 | 102-b Kraft Ave | 90 |
| 0240-26-161671 | Restaurant | 2026-12-03 | 3787 Crompond Rd | 90 |
| 0267-26-161582 | Food & Beverage Business | 2026-12-01 | 27 Campwoods Rd | 81 |
| 0340-26-161456 | Restaurant | 2026-11-30 | 3 Westchester Park Dr | 88 |
| 0416-26-161273 | Restaurant Brewer | 2026-11-27 | 30 Broad St | 87 |
| 0081-26-161071 | Grocery Store | 2026-11-24 | 296 Mclean Ave | 80 |
| 0081-26-160965 | Grocery Store | 2026-11-23 | 392 Palmer Ave | 80 |

### Sample kept (Stamford)

| id | description | issue date | address | score |
| --- | --- | --- | --- | ---: |
| LIP.0012056 | Commercial | 2026-12-12 | 837 E Main St | 88 |
| LCA.0009107.P-CW | Commercial | 2026-12-09 | 470 W. Main Street | 86 |
| LCA.0009019 | Commercial | 2026-12-09 | 80 Largo Dr | 86 |
| LIR.0021833 | Commercial | 2026-12-09 | 108 Prospect Street | 86 |
| LCA.0007632 | Commercial | 2026-12-06 | 100 Washington Blvd | 84 |
| LGB.0013985 | Commercial | 2026-12-06 | 1990 West Main St | 84 |
| LIP.0016226 | Commercial | 2026-12-07 | 268-270 Greenwich Avenue | 85 |
| LIR.0021205 | Commercial | 2026-12-06 | 100 Greyrock Pl # S001 | 84 |
| LIR.0021295 | Commercial | 2026-12-07 | 113 W Main St | 85 |
| LCA.0008345 | Commercial | 2026-12-04 | 929 Hope St | 83 |

## Commercial + relevance classifier (live samples)

Generated 2026-12-12T08:10:25.965Z

| city | fetched | kept | residential | unknown | not-relevant | kept % |
|---|---:|---:|---:|---:|---:|---:|
| nyc | 200 | 17 | 61 | 118 | 4 | 8.5% |
| chicago | 200 | 32 | 25 | 89 | 54 | 16% |
| austin | 200 | 16 | 160 | 0 | 24 | 8% |
| seattle | 200 | 34 | 145 | 0 | 21 | 17% |
| los_angeles | 400 | 260 | 18 | 0 | 122 | 65% |
| san_francisco | 200 | 13 | 136 | 6 | 45 | 6.5% |
| miami_dade | 200 | 13 | 123 | 0 | 64 | 6.5% |
| bergen | 400 | 287 | 87 | 0 | 26 | 71.8% |
| nassau | 199 | 199 | 0 | 0 | 0 | 100% |
| suffolk | 197 | 197 | 0 | 0 | 0 | 100% |
| westchester | 198 | 198 | 0 | 0 | 0 | 100% |
| fairfield_ct | 200 | 199 | 1 | 0 | 0 | 99.5% |
| washington_dc | 200 | 4 | 161 | 5 | 30 | 2% |
| baltimore | 200 | 44 | 39 | 39 | 78 | 22% |
| durham | 200 | 32 | 10 | 0 | 158 | 16% |
| raleigh | 200 | 48 | 0 | 0 | 152 | 24% |
| charlotte | 194 | 14 | 5 | 0 | 175 | 7.2% |
| nashville | 200 | 100 | 53 | 0 | 47 | 50% |
| orlando | 100 | 45 | 1 | 0 | 54 | 45% |
| tampa | 200 | 53 | 63 | 0 | 84 | 26.5% |
| memphis | 200 | 17 | 135 | 28 | 20 | 8.5% |
| pittsburgh | 200 | 183 | 14 | 0 | 3 | 91.5% |

## nyc

Kept samples:
- 249 BRIGHTON BEACH AVENUE — Other · Other · ALT-CO - New Building with Existing Elements to Remain · VERTICAL AND HORIZONTAL ENLARGEMENT OF EXISTING (commercial keyword; new building)
- 5109 5 AVENUE — Other · Other · Alteration CO · application filed for relocation of egress stair, and full gut renovation, and full faca (commercial keyword; sign/facade/storefront)
- 29 HURON STREET — Other · Other · Alteration CO · JOB FILED EXISTING COMMERCIAL SPACE TO INSTALL NEW PLUMBING FIXTURES FOR A NEW DAYCARE F (commercial keyword; change of use)
- 42-59 CRESCENT STREET — Other · Other · Alteration · ERECT ILLUMINATED, ACCESSORY BUSINESS CHANNEL LETTER WALL SIGN-A, NO CHANGE TO USE, EGRESS  (sign keyword; sign/facade/storefront)
- 541 COLUMBUS AVENUE — Other · Other · Alteration · Modification provide new ductwork, new spilt VRF heat pump system with three new indoor uni (commercial keyword; change of use)
- 3251 WESTCHESTER AVENUE — Other · Other · New Building · FOUNDATION OF NEW 7 STORY CONCRETE COMMERCIAL BUILDING WITH CELLAR (commercial keyword; new building)
- 35 HOWARD STREET — Other · Other · Alteration · INTERIOR RENOVATION OF RETAIL SPACE. NO CHANGE IN OCCUPANCY, USE OR EGRESS. (retail keyword; restaurant/retail/hotel/office alteration)
- 29-05 120 STREET — Other · Other · Alteration · Installation of concrete footing and mat slab for one-story factory building. (commercial keyword; alteration with scope)
- 136-76 39 AVENUE — Other · Other · ALT-CO - New Building with Existing Elements to Remain · EXTENSION OF EXISTING 1 STORY COMMERCIAL BUILDI (commercial keyword; new building)
- 138 EAST   80 STREET — Other · Other · Alteration · PROPOSE STRUCTURAL WORK FILED IN CONJUNCTION WITH GC #M00605133 FOR INTERIOR TENANT FIT-OUT (tenant fit-out; tenant fit-out)

Top residential reasons/descriptions:
- 43× residential keyword
- 8× Other building type with residential signal
- 7× homeowner work on dwelling
- 3× residential beats commercial keywords
- 2× desc:HEREWITH TO PROPOSE  ( 2 ) STORY ( 2 ) FAMILY DWELLING WITH 
- 2× desc:ALT-CO - New Building with Existing Elements to Remain
- 2× desc:APPLICATION IS FILED FOR THE INSTALLATION OF 8'-0' HIGH TEMP
- 2× desc:Moderate Interior Renovation of Partitions,GWB,Trim,Tilework
- 1× desc:HEREWITH FILING FOR AN EXISTING CURB CUT. CONSTRUCTION WORK 
- 1× desc:CONSTRUCT A TWO-FAMILY RESIDENCE WITH ACCESSORY OFF-STREET P

Top unknown reasons/descriptions:
- 111× Other/Other without commercial evidence
- 7× no use data
- 7× desc:Alteration
- 6× desc:New Building
- 2× desc:No Work
- 1× desc:DISMANTLE OF STACK & SILOS WITH ASSOCIATED STRUCTURES WITH I
- 1× desc:INSTALLATION OF PLYWOOD FENCE DURING NEW BUILDING CONSTRUCTI
- 1× desc:PLUMBING WORK ASSOCIATED WITH M01189090-I1 ONLY. ALL WORK IS
- 1× desc:Mechanical work at areas indicated as shown on plans filed h
- 1× desc:elevator modernization scope of work

Top not-relevant reasons:
- 3× trade/maintenance only
- 1× no relevant work scope

> **Flag:** kept 17 (8.5%) — check field mapping / server-side filter.

## chicago

Kept samples:
- 10012 S WESTERN AVE — Commercial · PERMIT - RENOVATION/ALTERATION · PERMIT - RENOVATION/ALTERATION · 2019 CBRC: INTERIOR ALTERATION TO AN EXIS (commercial keyword; alteration with scope)
- 3735 N BOSWORTH AVE — Commercial · PERMIT - RENOVATION/ALTERATION · PERMIT - RENOVATION/ALTERATION · REVISION TO PERMIT #101081754 FOR STRUCTU (commercial keyword; alteration with scope)
- 235 W 104TH ST — Commercial · PERMIT - RENOVATION/ALTERATION · PERMIT - RENOVATION/ALTERATION · SELF CERT 2019 CBC: GUT REHAB PERMIT FOR  (commercial keyword; alteration with scope)
- 1008 N DAMEN AVE — Commercial · PERMIT - RENOVATION/ALTERATION · PERMIT - RENOVATION/ALTERATION · SPR 2019 CBC. NEW OPEN STEEL/ WOOD PERGOL (commercial keyword; alteration with scope)
- 1101 W WAVELAND AVE — Commercial · PERMIT - NEW CONSTRUCTION · PERMIT - NEW CONSTRUCTION · PERMIT EXPIRES ON 02/10/2027 ERECTION STARTS: 1/5/2 (commercial keyword; new building)
- 4307 W THOMAS ST — PERMIT – EXPRESS PERMIT PROGRAM · Masonry Work · PERMIT – EXPRESS PERMIT PROGRAM · TUCKPOINTING AND UNIT MASONRY REPAIR  (commercial keyword; sign/facade/storefront)
- 1070 W BERWYN AVE — PERMIT - SIGNS · PERMIT - SIGNS · PERMIT - SIGNS · ILLUMINATED BLADE SIGN USED FOR BUSINESS IDENTIFICATION (sign keyword; sign/facade/storefront)
- 5122 N LEAVITT ST — Commercial · PERMIT - NEW CONSTRUCTION · PERMIT - NEW CONSTRUCTION · SELF-CERT 2019 CBRC. NEW CONSTRUCTION : 3-STORY 3-D (commercial keyword; new building)
- 9985 S BEVERLY AVE — PERMIT – EXPRESS PERMIT PROGRAM · Nonstructural Interior Work · PERMIT – EXPRESS PERMIT PROGRAM · SCOPE: NONSTRUCTURAL I (non-residential class; alteration with scope)
- 1070 W BERWYN AVE — PERMIT - SIGNS · PERMIT - SIGNS · PERMIT - SIGNS · AWNING WITH PAINTED LETTER USED FOR BUSINESS IDENTIFICATION (sign keyword; sign/facade/storefront)

Top residential reasons/descriptions:
- 24× residential beats commercial keywords
- 1× desc:SPR 2019 CBRC: SINGLE FAMILY RESIDENCE - INTERIOR REHAB AND 
- 1× desc:INTERIOR ALTERATIONS + REPLACEMENT OF REAR WOOD PORCH (SAME 
- 1× desc:SELF-CERT 2019 CBRC: INTERIOR RENOVATION AND FIRE DAMAGE REP
- 1× desc:SC 2019 CBRC: RENOVATION OF BASEMENT UNIT IN BRICK APARTMENT
- 1× desc:SPR; CBRC 2019: EXISTING TWO-STORY BRICK BUILDING. EXISTING 
- 1× desc:SPR 2019 CBC: INTERIOR RENOVATION TO AN EXIST. 2-STORY SINGL
- 1× desc:SPR 2019 CBC REPLACE REAR 3 STORY OPEN PORCH ON AN EXISTING 
- 1× desc:REVISION TO EXIST. PERMIT #101051160 - EXIST. STRUCTURE REIN
- 1× desc:SELF-CERT 2019 CBC: INTERIOR ALTERATIONS AND NEW SECOND STOR

Top unknown reasons/descriptions:
- 89× no use data
- 9× desc:LINE VOLTAGE ELECTRICAL WORK. REPAIR OR ALTER DEVICES ON EXI
- 6× desc:LINE VOLTAGE ELECTRICAL WORK. NEW PERMANENT 200 AMP SERVICE 
- 6× desc:ELECTRICAL MAINTENANCE PERMIT. OCCUPANCY: EDUCATION. START D
- 5× desc:INSTALL SOLAR PANELS ON ROOF OF PRINCIPAL BUILDING. ROOF TYP
- 4× desc:PURPOSE: NEW/REPLACEMENT INSTALLATION. WOOD FENCE - 6'-0' ' 
- 3× desc:LOW VOLTAGE/COMMUNICATION ELECTRICAL WORK. INSTALL DATA/VIDE
- 3× desc:TUCKPOINTING AND UNIT MASONRY REPAIR / REPLACEMENT: 1000 SQ.
- 2× desc:TUCKPOINTING AND UNIT MASONRY REPAIR / REPLACEMENT: 100 SQ. 
- 2× desc:PURPOSE: NEW/REPLACEMENT INSTALLATION. VINYL/PVC FENCE - 6'-

Top not-relevant reasons:
- 37× trade/maintenance only
- 17× no relevant work scope

> **Flag:** kept 32 (16%) — check field mapping / server-side filter.

## austin

Kept samples:
- 7717 SOUTHWEST PKWY BLDG 1 UNIT 200 — Commercial · Sign Permit · Electrical Permit · Install illuminated channel letters with raceway CLS Living and LOGO nort (sign keyword; sign/facade/storefront)
- 2901 S CAPITAL OF TEXAS HWY NB BLDG 7 — Commercial · Sign Permit · Electrical Permit · ALTAR sign that goes on the wall back of the building (sign keyword; sign/facade/storefront)
- 120 W SLAUGHTER LN — Commercial · Sign Permit · Electrical Permit · Install (1) set of illuminated channel letters reading Harbor Health (sign keyword; sign/facade/storefront)
- 12901 N IH 35 SVRD NB BLDG 2 UNIT 200 — Commercial · Sign Permit · Electrical Permit · Install illuminated channel letters Golf Lounge 18 and LOGO west/front (sign keyword; sign/facade/storefront)
- 2106 W BEN WHITE BLVD SVRD WB — Commercial · C-1000 Commercial Remodel · Building Permit · Install new 11.5 kW ESS (commercial keyword; alteration with scope)
- 7717 SOUTHWEST PKWY BLDG 1 UNIT 200 — Commercial · Sign Permit · Electrical Permit · Install illuminated channel letters with raceway CLS Living west elevatio (sign keyword; sign/facade/storefront)
- 4361 S CONGRESS AVE BLDG 3 — Commercial · C-1000 Commercial Remodel · Building Permit · Repair water-damaged balconies breezeways and corridors; sele (commercial keyword; alteration with scope)
- 2219 WESTLAKE DR UNIT 200 — Commercial · C-1000 Commercial Remodel · Building Permit · Interior remodel existing admin office space. 2nd Floor (Suit (commercial keyword; restaurant/retail/hotel/office alteration)
- 555 E 5TH ST UNIT 521 — Commercial · C-1000 Commercial Remodel · Building Permit · Interior remodel that includes a structural element (commercial keyword; alteration with scope)
- 13343 N US 183 HWY SVRD NB UNIT 295 — Commercial · C-1000 Commercial Remodel · Electrical Permit · 2ND GENERATION TENANT IMPROVEMENT CONVERTING AN (E) WHITE0B (tenant fit-out; tenant fit-out)

Top residential reasons/descriptions:
- 133× residential keyword
- 24× homeowner work on dwelling
- 20× desc:BASE: Installing a backup battery system and additional mete
- 14× desc:Replacement of complete existing central heat and air system
- 3× desc:Install Level 2 EV Charger
- 3× residential beats commercial keywords
- 2× desc:Interior renovation of a two-story multi-family building. Co
- 2× desc:Express- Tub to shower replacement prefab base in same footp
- 2× desc:Express: Tub to shower replacement in the same location per 
- 2× desc:ePlan: Residential Expedited Review - New Autofill/Heated Po

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 21× trade/maintenance only
- 3× no relevant work scope

> **Flag:** kept 16 (8%) — check field mapping / server-side filter.

## seattle

Kept samples:
- 2500 FRANKLIN AVE E — Non-Residential · Institutional · Addition/Alteration · Reroofing and associated maintenance and weatherproofing improve (non-residential class; addition)
- 611 12TH AVE S — Non-Residential · Institutional · Addition/Alteration · Construct repairs and alterations to existing medical office bui (non-residential class; addition)
- 102 LAKESIDE AVE — Non-Residential · Commercial · Change of Use Only - No Construction · SHORELINE DEVELOPMENT PERMIT TO PARK TWO TEMPORARY (non-residential class; change of use)
- 6050 EAST MARGINAL WAY S — Non-Residential · Commercial · Addition/Alteration · Stand-alone battery storage/testing/monitoring containers. (non-residential class; addition)
- 307 3RD AVE S — Non-Residential · Commercial · Addition/Alteration · May need to add seismic bracing to parapet walls. (non-residential class; addition)
- 10007 61ST AVE S — Non-Residential · Institutional · Change of Use Only - No Construction · Change of Occupancy from a Residential Day Care (non-residential class; change of use)
- 1201 3RD AVE — Non-Residential · Commercial · Addition/Alteration · Construct parapet repairs at rooftop of existing commercial buildin (non-residential class; addition)
- 800 OCCIDENTAL AVE S — Non-Residential · Commercial · Addition/Alteration · Interior TI: relocation of meeting pod in Lumen Field Executive Sui (non-residential class; addition)
- 207 BOREN AVE N — Non-Residential · Commercial · Addition/Alteration · Construct Tenant Improvement Project at 207 Boren Ave N. Installing (non-residential class; addition)
- 616 BATTERY ST — Non-Residential · Vacant Land · Addition/Alteration · Construct alterations and additions to public park  per plan. (non-residential class; addition)

Top residential reasons/descriptions:
- 94× residential keyword
- 24× multifamily / apartment-only
- 22× homeowner work on dwelling
- 5× residential beats commercial keywords
- 2× desc:I want to add ADU in the backyard
- 2× desc:We would like to build a new multi family project on this pr
- 2× desc:REMOVE EXISTING STRUCTURES  CONSTRUCT 8 NEW SFRs W/ ADUs AND
- 2× desc:DEMOLISH EXISTING SINGLE FAMILY HOME. BUILD TWO (2) NEW SING
- 2× desc:DEMOLISH EXISTING SINGLE FAMILY HOME. BUILD TWO (2) DUPLEXES
- 2× desc:This is a project to split the lot and build 2 new homes wit

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 15× no relevant work scope
- 6× trade/maintenance only

> **Flag:** kept 34 (17%) — check field mapping / server-side filter.

## los_angeles

Kept samples:
- 5400 S BEETHOVEN ST 1st Floor — School Building · School Building · Bldg-Alter/Repair · eplan: TENANT IMPROVEMENT TO AN EXISTING (E Occupancy) PRIVATE K (tenant fit-out; tenant fit-out)
- 7101 N CASE AVE — Warehouse · Warehouse · Bldg-Alter/Repair · REMOVE PORTIONS OF (E) CONCRETE SLAB INSIDE WAREHOUSE AND REPLACE WITH NEW R (commercial keyword; alteration with scope)
- 6600 N TOPANGA CANYON BLVD 99 & 99A — Retail · Retail · Bldg-Alter/Repair · EPLAN. TENANT IMPROVEMENT FOR RECONFIGURATION OF EXISTING TENANT SPACES 99 AND 99A (retail keyword; tenant fit-out)
- 433 S COLYTON ST — Massage Parlor · Massage Parlor · Bldg-Alter/Repair · EPLAN **Supplemntal To Permit # 24016-10000-31545 :Deferred submit (commercial keyword; alteration with scope)
- 18408 W OXNARD ST — Warehouse · Warehouse · Bldg-Alter/Repair · EPLAN: SUPPLEMENTAL PERMIT TO 26010 - 20000 - 00162 TO REVISE PLANS (commercial keyword; alteration with scope)
- 1300 S 4TH AVE — Office · Office · Bldg-Alter/Repair · CHANGE OF USE FROM RETAILL TO OFFICE AND NO NEW CONSTRUCTION PROPOSED. (retail keyword; new building)
- 2911 W TEMPLE ST — Office · Office · Bldg-Alter/Repair · In an (e) office...Remedial drainage repair & (n) interior wall attached to (e) ex (sign keyword; restaurant/retail/hotel/office alteration)
- 221 S GRAND AVE 111 — Art Gallery · Art Gallery · Bldg-Alter/Repair · TENANT IMPROVEMENT FOR EXISTING GALLERY SPACE 111. (tenant fit-out; tenant fit-out)
- 221 S GRAND AVE 3RD FL — Museum non-profit · Museum non-profit · Bldg-Alter/Repair · ALTERATION TO TEMP ART WALLS IN EXISTING 3 STORY ART MUSEUM. (commercial keyword; change of use)
- 1950 S AVENUE OF THE STARS — Office · Office · Bldg-Alter/Repair · E-plan. Deferred Submittal.  Install window washing equipment for building mainten (commercial keyword; restaurant/retail/hotel/office alteration)

Top residential reasons/descriptions:
- 18× residential beats commercial keywords
- 3× desc:Re-roof with Class A or B material weighing less than 6 poun
- 1× desc:EPLAN. CHANGE OF USE FROM ELECTRIC SHOP AND DWELLING TO AUTM
- 1× desc:Supplemental to permit # 24016-10000-33944 to change the add
- 1× desc:Supplemental to 19010-10000-03834 for  ERRC Equipment Room a
- 1× desc:EPLAN:  TENANT IMPROVEMENT - SENIOR SERVICE.  TENANT IMPROVE
- 1× desc:eplan: R2 OCCUPANCY; PROVIDE ACCESSIBLE EXTERIOR DOORS AT TH
- 1× desc:Supplemental to 19010-10000-03834 to remove previously requi
- 1× desc:ePlan: DEMO (E) WAREHOUSE AND APARTMENT HOUSE. "COMPLY WITH 
- 1× desc:Supplemental to 22010-10000-01882 to capture an additional d

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 76× trade/maintenance only
- 46× no relevant work scope

## san_francisco

Kept samples:
- 330 Townsend St — B · office · otc alterations permit · interior improvement- removing non structural walls, adding 1st floor kitchenette, (B use group; restaurant/retail/hotel/office alteration)
- 1108 Stockton St — M · retail sales · otc alterations permit · revision to 202510318627 to include partions, storefront changes, and store  (M use group; sign/facade/storefront)
- 2325 Ocean Av — M · retail sales · otc alterations permit · t.i. of existing 560 sf ground floor commercial space. remove non bearing in (M use group; restaurant/retail/hotel/office alteration)
- 3 Embarcadero Center — B · office · otc alterations permit · 27th floor-suite #2750: interior tenant improvement to existng tenant space to pro (B use group; tenant fit-out)
- 601 California St — B · office · otc alterations permit · disabled access compliance status for 2nd floor through 20th floor. accessible ele (B use group; sign/facade/storefront)
- 207 Powell St — M,B · retail sales · otc alterations permit · structural work comprises of replacement of the subsidewalk basement roof  (M,B use group; relevant scope keyword)
- 217 Powell St — M,B · retail sales · otc alterations permit · structural work comprises of replacement of the subsidewalk basement roof  (M,B use group; relevant scope keyword)
- 496 Eddy St — M,R-2 · retail sales · otc alterations permit · legalization of existing wells wvu-96 ventless kitchen hood installation (M,R-2 mixed use group; relevant scope keyword)
- 555 Mission St — B · office · otc alterations permit · 24/f: adding a 2-way communication device in the freight elevator vestibule of an  (B use group; tenant fit-out)
- 789 Mission St — M · retail sales · otc alterations permit · replacement of storeroom door at 2nd level. — Use: retail sales — Occupancy: (M use group; relevant scope keyword)

Top residential reasons/descriptions:
- 91× R-3 use group
- 45× R-2 use group
- 4× desc:project proposes install 3 ducted inverter heatpump systems 
- 4× desc:to obtain final inspection for work approved under pa# 20250
- 2× desc:renewal — Use: 1 family dwelling — Occupancy: R-3
- 2× desc:reference previously approved permit 202502240955 — Use: apa
- 2× desc:renew — Use: 2 family dwelling — Occupancy: R-3
- 2× desc:renovate upper & lower units, new kitchens, renovate bathroo
- 2× desc:to comply with physical inspection report #cc8652: general b
- 2× desc:rear exterior stair repair, less than 50%. replace with new 

Top unknown reasons/descriptions:
- 6× no use data
- 1× desc:addressing permit: create sub addresses for 2203 25th st: un
- 1× desc:addressing permit: create the address 240 23rd st — Use: vac
- 1× desc:placement and use of outdoor wood fire doner grill, cold pre
- 1× desc:the project will consist of new utility connection equipment
- 1× desc:treasure island ferry electrification project provide (n) el
- 1× desc:addressing permit: create the address 320 trade winds ave — 

Top not-relevant reasons:
- 24× no relevant work scope
- 21× trade/maintenance only

> **Flag:** kept 13 (6.5%) — check field mapping / server-side filter.

## miami_dade

Kept samples:
- 1 MIA SOUTH TERM GSE — Commercial · BLDG · BLDG · WINDOW INSTALLATN — STOREFRONT DOOR (retail keyword; sign/facade/storefront)
- 1 MIA CC D34 2ND FLOOR — Commercial · BLDG · BLDG · GENERAL (COUNTY) — INTERIOR REMODEL (commercial keyword; alteration with scope)
- 12321 SW 128 ST BLDG B — Commercial · BLDG · BLDG · WINDOW INSTALLATN — STOREFRONT (retail keyword; sign/facade/storefront)
- 8888 SW 136 ST — Commercial · BLDG · BLDG · SIGN (NON ELEC) — PROJECTING SIGN (sign keyword; sign/facade/storefront)
- 7024 SW 24 ST — Commercial · ELEC · ELEC · DATA COMMUNICATION CABLES — INTERIOR REMODEL (commercial keyword; alteration with scope)
- 3200 NW 37 ST — Commercial · ELEC · ELEC · ELECTRICAL SIGN — EAST ELEV. SIGN B (sign keyword; sign/facade/storefront)
- 7535 SW 88 ST — Commercial · PLUM · PLUM · PLUMBING — TENANT IMPROVEMENT (tenant fit-out; tenant fit-out)
- 3200 NW 37 ST — Commercial · ELEC · ELEC · ELECTRICAL SIGN — ILLUM SIGN N. ELEV. (sign keyword; sign/facade/storefront)
- 8888 SW 136 ST — Commercial · BLDG · BLDG · SIGN (NON ELEC) — PROJECTING SIGN (sign keyword; sign/facade/storefront)
- 8475 CORAL WAY — Commercial · ELEC · ELEC · ELECTRICAL SIGN — NORTH ELEV. SIGN ER (sign keyword; sign/facade/storefront)

Top residential reasons/descriptions:
- 80× residential keyword
- 42× homeowner work on dwelling
- 6× desc:GRAVEL, SBS, SINGLE PLY, ETC. — ASPHALT (FIBERGLASS) SHINGLE
- 3× desc:TILE ROOF — REROOF
- 2× desc:METAL, WOOD SHINGLES & SHAKES — REROOF
- 2× desc:POOL PIPING — NEW POOL
- 2× desc:ELECTRICAL — EV CHARGER
- 2× desc:GRAVEL, SBS, SINGLE PLY, ETC. — METAL, WOOD SHINGLES & SHAKE
- 2× desc:FENCE — LEGALIZATION
- 1× desc:PLUMBING — PLUMB FOR ADDITIONE

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 33× trade/maintenance only
- 31× no relevant work scope

> **Flag:** kept 13 (6.5%) — check field mapping / server-side filter.

## bergen

Kept samples:
- GLEN ROCK — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)
- RAMSEY — U · Accessory buildings and miscellaneous structures · Alteration · Out of Scope OTHER (U use group; alteration with scope)
- GLEN ROCK — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)
- PARK RIDGE — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)
- DEMAREST — U · Accessory buildings and miscellaneous structures · Alteration · Out of Scope OTHER (U use group; alteration with scope)
- RIDGEWOOD — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)
- ALPINE — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)
- RIDGEWOOD — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)
- ENGLEWOOD CLIFFS — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)
- LYNDHURST — B · Business Uses · Alteration · Out of Scope OTHER (B use group; alteration with scope)

Top residential reasons/descriptions:
- 51× R-2 use group
- 47× desc:Out of Scope OTHER
- 35× desc:Residential ALTER
- 18× residential keyword
- 17× residential beats commercial keywords
- 3× desc:5+ Family Buildings NEW
- 2× desc:Single-Family Detached NEW
- 1× R-1 use group

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 26× no relevant work scope

## nassau

Kept samples:
- 1023-1025 Park Blvd — Commercial · Temporary retail · New business signal · Bivco Ohana LLC — Temporary retail — Signal: NY State Liquor Autho (sign keyword; new business signal)
- 25 Middle Neck Rd — Commercial · Temporary retail · New business signal · GASLONG THAI RESTAURANT — Temporary retail — Signal: NY State Liqu (sign keyword; new business signal)
- 319 WOODCLEFT AVENUE — Commercial · Additional Bar · New business signal · BRACCO'S CLAM & OYSTER BAR INC — Additional Bar — Signal: NY State L (sign keyword; new business signal)
- 143 Tulip Ave — Commercial · Food & Beverage Business · New business signal · Misto — Food & Beverage Business — Signal: NY State Liquor (sign keyword; new business signal)
- 34 Audrey Ave — Commercial · Restaurant · New business signal · Hoshi — Restaurant — Signal: NY State Liquor Authority license, licensed (sign keyword; new business signal)
- 319 WOODCLEFT AVENUE — Commercial · Restaurant · New business signal · BRACCO'S CLAM & OYSTER BAR — Restaurant — Signal: NY State Liquor Author (sign keyword; new business signal)
- 427 CENTRAL AVE — Commercial · Restaurant · New business signal · CIMINELLI PIZZA — Restaurant — Signal: NY State Liquor Authority license (sign keyword; new business signal)
- 1902 Hempstead Tpke — Commercial · Restaurant · New business signal · Shake Shack — Restaurant — Signal: NY State Liquor Authority license, li (sign keyword; new business signal)
- 142-144 Spruce St — Commercial · Restaurant · New business signal · BARBACOA BURGER HOUSE — Restaurant — Signal: NY State Liquor Authority l (sign keyword; new business signal)
- 470 NEWBRIDGE RD — Commercial · Food & Beverage Business · New business signal · TIPSY BARREL — Food & Beverage Business — Signal: NY State (sign keyword; new business signal)

Top residential reasons/descriptions:

Top unknown reasons/descriptions:

Top not-relevant reasons:

## suffolk

Kept samples:
- 38355 Main Road — Commercial · Manufacturer's Temporary · New business signal · Saltbird Holdings LLC — Manufacturer's Temporary — Signal: (sign keyword; new business signal)
- 19 Grand Ave — Commercial · Temporary retail · New business signal · CXR HOSPITALITY LLC — Temporary retail — Signal: NY State Liquor A (sign keyword; new business signal)
- 1462 Flanders Rd — Commercial · Grocery Store · New business signal · Food Mart — Grocery Store — Signal: NY State Liquor Authority license (sign keyword; new business signal)
- 2 SOUND RD — Commercial · Food & Beverage Business · New business signal · BLUE WATER FISH — Food & Beverage Business — Signal: NY St (sign keyword; new business signal)
- 1643 Islip Ave — Commercial · Grocery Store · New business signal · Rio Dulce Deli — Grocery Store — Signal: NY State Liquor Authority li (sign keyword; new business signal)
- 1241 Middle Country Rd — Commercial · Food & Beverage Business · New business signal · The Backyard — Food & Beverage Business — Signal: NY State (sign keyword; new business signal)
- 183 S OCEAN AVE — Commercial · Grocery Store · New business signal · LA CONFIANZA SUPERMARKET — Grocery Store — Signal: NY State Liquor Au (sign keyword; new business signal)
- 45 ROUTE 111 — Commercial · Restaurant · New business signal · MYKONOS GREEK RESTAURANT — Restaurant — Signal: NY State Liquor Authorit (sign keyword; new business signal)
- 1255 MELVILLE RD — Commercial · Restaurant · New business signal · VERONA — Restaurant — Signal: NY State Liquor Authority license, license (sign keyword; new business signal)
- 5 Railroad Ave — Commercial · Wholesaler's Temporary · New business signal · Port Jeff Beverage — Wholesaler's Temporary — Signal: NY Sta (sign keyword; new business signal)

Top residential reasons/descriptions:

Top unknown reasons/descriptions:

Top not-relevant reasons:

## westchester

Kept samples:
- 535 Boston Post Rd — Commercial · Restaurant · New business signal · Shake Shack — Restaurant — Signal: NY State Liquor Authority license, li (sign keyword; new business signal)
- 27 CENTER ST — Commercial · Restaurant · New business signal · SLYCE — Restaurant — Signal: NY State Liquor Authority license, licensed (sign keyword; new business signal)
- 989 MAIN STREET — Commercial · Grocery Store · New business signal · REMIS PLACE — Grocery Store — Signal: NY State Liquor Authority licen (sign keyword; new business signal)
- 146 Lockwood Ave — Commercial · Grocery Store · New business signal · Bryn Mawr IGA — Grocery Store — Signal: NY State Liquor Authority lic (sign keyword; new business signal)
- 325 Route 100 — Commercial · Drug Store · New business signal · CVS/Pharmacy # 531 — Drug Store — Signal: NY State Liquor Authority lice (sign keyword; new business signal)
- 18 20 PARK PLACE — Commercial · Food & Beverage Business · New business signal · PETES PARK PLACE TAVERN INC — Food & Beverage Business — S (sign keyword; new business signal)
- 942 MCLEAN AVE — Commercial · Food & Beverage Business · New business signal · FAGAN'S ALE HOUSE — Food & Beverage Business — Signal: NY  (sign keyword; new business signal)
- 574 Yonkers Ave — Commercial · Club · New business signal · Yonkers City Post #1666 VFW of the United States Inc — Club — Signal: NY State (sign keyword; new business signal)
- 3699 HILL BOULEVARD — Commercial · Food & Beverage Business · New business signal · VALLEY LANES — Food & Beverage Business — Signal: NY State (sign keyword; new business signal)
- 429 Mamaroneck Ave — Commercial · Temporary retail · New business signal · MAMARONECK ORGANIC MART & MORE CORP. — Temporary retail — Signal:  (sign keyword; new business signal)

Top residential reasons/descriptions:

Top unknown reasons/descriptions:

Top not-relevant reasons:

## fairfield_ct

Kept samples:
- 1 BARRY PL — Commercial · Commercial · New business signal · ABIGAIL KIRSCH CONNECTICUT — LCT.0000550 — Signal: CT liquor permit, lic (sign keyword; new business signal)
- 1 BARRY PL — Commercial · Commercial · New business signal · ABIGAIL KIRSCH CONNECTICUT — LCT.0000550 — Signal: CT liquor permit, lic (sign keyword; new business signal)
- 29 SUNNYSIDE AVE — Commercial · Commercial · New business signal · FOODCART & MOBILE KITCHEN SERVIES — LCT.0000051 — Signal: CT liquor perm (sign keyword; new business signal)
- 88 GATEHOUSE RD — Commercial · Commercial · New business signal · FLIK INTERNATIONAL CORP — LCT.0000055 — Signal: CT liquor permit, licens (sign keyword; new business signal)
- 65 RESEARCH DR — Commercial · Commercial · New business signal · MARCIA SELDEN CUSTOM CATERING LLC — LCT.0000147 — Signal: CT liquor perm (sign keyword; new business signal)
- 23 ACOSTA ST — Commercial · Commercial · New business signal · AUX DELICES FOODS LLC — LCT.0000156 — Signal: CT liquor permit, licensed (sign keyword; new business signal)
- 451 STILLWATER RD — Commercial · Commercial · New business signal · ZODY'S 19TH HOLE — LCT.0000390 — Signal: CT liquor permit, licensed Aug  (sign keyword; new business signal)
- 652 GLENBROOK RD UNIT 101-8 — Commercial · Commercial · New business signal · PALMERS SUPER MARKET NO 2 — LCT.0000507 — Signal: CT liquor permit, lice (sign keyword; new business signal)
- 105 OLD LONG RIDGE RD — Commercial · Commercial · New business signal · LAROCCA'S COUNTRY MARKET — LCT.0000583 — Signal: CT liquor permit, licen (sign keyword; new business signal)
- 789 E MAIN ST — Commercial · Commercial · New business signal · SUNSHINE CUISINE — LCT.0000634 — Signal: CT liquor permit, licensed Jun  (sign keyword; new business signal)

Top residential reasons/descriptions:
- 1× residential beats commercial keywords
- 1× desc:MURPHYS TOWNHOUSE — LCA.0005161 — Signal: CT liquor permit, 

Top unknown reasons/descriptions:

Top not-relevant reasons:

## washington_dc

Kept samples:
- 200 MASSACHUSETTS AVE NW, WASHINGTON, DC 20001 — Commercial · CONSTRUCTION · CONSTRUCTION / MISCELLANEOUS / AFTER HOURS · AFTER HOURS WORK PERMIT IN CONJUNCTION WITH TL2 (commercial keyword; tenant fit-out)
- 600 5TH ST NW, WASHINGTON, DC 20001 — Commercial · CONSTRUCTION · CONSTRUCTION / MISCELLANEOUS / AFTER HOURS · INTERIOR ALTERATION OF NEW TENANT FIT-OUT OF LE (tenant fit-out; tenant fit-out)
- 527 8TH ST SE, WASHINGTON, DC 20003 — Commercial · CONSTRUCTION · CONSTRUCTION / DEMOLITION / NA · HISTORIC

PARTIAL DEMOLITION OF EXISTING 2-STORY RESTAURA (commercial keyword; relevant scope keyword)
- 1330 CONNECTICUT AVE NW, WASHINGTON, DC 20036 — Commercial · CONSTRUCTION · CONSTRUCTION / SIGN / NA · Revision to permit SG2500392 for Non-illuminated blade sign — Zon (sign keyword; sign/facade/storefront)

Top residential reasons/descriptions:
- 140× residential keyword
- 31× desc:Zoning RF-1
- 18× homeowner work on dwelling
- 11× desc:Zoning R-1B
- 11× desc:Zoning R-3
- 9× desc:Zoning R-2
- 7× desc:Zoning RA-1
- 5× desc:Plumbing trade Permit — Zoning RA-2
- 5× desc:Zoning RA-2
- 4× desc:Electrical Trade Permit — Zoning R-2

Top unknown reasons/descriptions:
- 5× no use data
- 1× desc:This supplemental permit was issued online. Use the Online P
- 1× desc:CONSTRUCTION / PERMIT / EXTENSION
- 1× desc:SUPPLEMENTAL / MECHANICAL / NA
- 1× desc:Zoning ARTS-3
- 1× desc:Electrical Trade Permit — Zoning WR-7

Top not-relevant reasons:
- 22× trade/maintenance only
- 8× no relevant work scope

> **Flag:** kept 4 (2%) — check field mapping / server-side filter.

## baltimore

Kept samples:
- 2001 E MONUMENT ST — Restaurant · Restaurant · Dunkin' · Replace Tankless gas water heater (commercial keyword; relevant scope keyword)
- 1703 ALICEANNA ST Baltimore Maryland 21231-2902 — (Commercial) Restaurant · (Commercial) Restaurant · 1703 ALICEANNA ST · UNDERPINNING OF EXISTING BASEMENT AREAS 26’-0”X  (commercial keyword; relevant scope keyword)
- 3600 CLIPPER MILL RD — Restaurant · Restaurant · LaCuchara Grease Duct · Replace existing grease duct, kitchen hood and roof mounted exhaust fa (commercial keyword; relevant scope keyword)
- 222 E REDWOOD ST — Commercial Composting Facility · Commercial Composting Facility · 222 E REDWOOD ST - BUILDING PERMIT · ****** Commercial (commercial keyword; sign/facade/storefront)
- 6564 REISTERSTOWN RD — Restaurant · Restaurant · Five Guys · Kitchen exhaust hood suppression system - Third Party Plan Review. (commercial keyword; relevant scope keyword)
- 2460 TERRAPIN WAY — Restaurant · Restaurant · Eggspectation 2460 Terrapin Way · Construction for interior tenant fit out of non-occupied ten (tenant fit-out; tenant fit-out)
- 4608 YORK RD — Beauty/Barber/Nail Salon · Beauty/Barber/Nail Salon · 4608 York Rd · ***** RENOVATION OF EXISTING STRUCTURE IN BASEMENT  (retail keyword; restaurant/retail/hotel/office alteration)
- 3200 EASTERN AVE — Office · Office · 3200 Eastern Ave · SCOPE OF WORK:
  ---- INTERIOR ALTERATINOS (UNDERPINNING) ------
 - Underpinning  (commercial keyword; restaurant/retail/hotel/office alteration)
- 2450 RYE ST — Restaurant · Restaurant · Hama Sushi · One Canopy mounted sign and one double-sided blade sign (sign keyword; sign/facade/storefront)
- 2401 LIBERTY HEIGHTS AVE — Retail Goods Establishment (No Alcoholic Beverages · Retail Goods Establishment (No Alcoholic Beverages · CVS - Baltimor (sign keyword; sign/facade/storefront)

Top residential reasons/descriptions:
- 23× residential beats commercial keywords
- 9× multifamily / apartment-only
- 7× residential keyword
- 2× desc:To use as a Single Family Dwelling
- 1× desc:Use premises for a Residential Care Facility for up to five 
- 1× desc:To use portion Unit 202 as a residential care up to 4 people
- 1× desc:Demo level 1 of existing attached rowhome. Demolition of non
- 1× desc:repair existing deck and railings  
interior building 
chang
- 1× desc:Unit 1F REMOVE 350 SQ FT OF DRYWALL LIVINGROOM, KITCHEN,AND 
- 1× desc:I just got possession of the building. There is lot of trash

Top unknown reasons/descriptions:
- 39× no use data
- 2× desc:Hook up pre-engineered fire suppression system (TANK Fire Su
- 1× desc:LIKE FOR LIKE REPLACEMENT ON 2 HVAC UNITS 
UNITS ARE THE SAM
- 1× desc:Replacing 8 plumbing fixtures, 50k water heater, 50k stove a
- 1× desc:Relocate 200amp 3phase line side service cable
Replace exist
- 1× desc:Service: per drawings from 2000A main breaker (presently ene
- 1× desc:Interior Trades only-
Modification of existing exhaust vent
- 1× desc:Additions to existing fire alarm system
- 1× desc:new interior gas lines, new interior unit heaters
UNIT A:  (
- 1× desc:Install 40 Voice/Data outlets

Top not-relevant reasons:
- 47× no relevant work scope
- 31× trade/maintenance only

## durham

Kept samples:
- 311 SHETLAND RD — Commercial · BI_BLD · BI_BLD · SMPR - FIRST FLOOR PRIMARY BATHROOM RENOVATION INCLUDING THE INSTALLATION OF ONE EXTERIOR (commercial keyword; alteration with scope)
- 5465 BAHAMA RD — Commercial · BI_BLD · BI_BLD · SMPR: Addition  MAIS 9300 sq ft  Proposed Impervious 5832 sq ft (commercial keyword; addition)
- 5465 BAHAMA RD — Commercial · BI_BLD · BI_BLD · SMPR: Addition  MAIS 9300 sq ft  Proposed Impervious 5832 sq ft (commercial keyword; addition)
- 418 QUAIL ROOST FARM RD — Commercial · BI_BLD · BI_BLD · //2024 code BM//SMPR - RENOVATION OF EXISTING HOME AND ADDITION OF DECK AND PORCH. MAIS:  (commercial keyword; addition)
- 501 MARE CT — Commercial · BI_BLD · BI_BLD · SMPR: Addition 15 percent MAIS (commercial keyword; addition)
- 3809 PAT TILLEY RD — Commercial · BI_BLD · BI_BLD · SMPR - Interior Renovation to convert exisiting loft into a bedroom (commercial keyword; alteration with scope)
- 11005 SOUTH LOWELL RD — Commercial · BI_BLD · BI_BLD · SMPR: Kitchen remodel (commercial keyword; alteration with scope)
- 10914 SOUTH LOWELL RD — Commercial · BI_BLD · BI_BLD · SMPR/ Addition of woodframed 12X 16 SHED (commercial keyword; addition)
- 6 PEARSE WYND RD — Commercial · BI_BLD · BI_BLD · SMPR- Bathroom renovation to include shower, tub, floor replacement. Replace vent fan. No (commercial keyword; alteration with scope)
- 114 VISTA DEL RIO DR — Commercial · BI_BLD · BI_BLD · SMPR/ Interior renovation of basement and bathrooms (commercial keyword; alteration with scope)

Top residential reasons/descriptions:
- 8× residential keyword
- 2× homeowner work on dwelling
- 1× desc:SMPR - 24x30 Detached Garage.  Parcel now has 6,013 sf of im
- 1× desc:SMPR - Install Residential In-ground pool / MAIS 117,990 PRO
- 1× desc:Building of primary residential dwelling. House will be appr
- 1× desc:NEW DETACHED 3 CAR GARAGE WITH ADU ABOVE / MAIS 30,375 PROPO
- 1× desc:SMPR- 16 X 28 DETACHED GARAGE- NO ELECTRIC, NO PLUMBING / no
- 1× desc:Construction of 632sqft cabin ADU. MAIS: 40,577 sqft, Propos
- 1× desc:NEW SINGLE FAMILY RESIDENTIAL HOME WITH DETATCHED UNCONDITIO
- 1× desc:SMPR - Residential Renovation - create entrance under baseme

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 137× no relevant work scope
- 21× trade/maintenance only

> **Flag:** kept 32 (16%) — check field mapping / server-side filter.

## raleigh

Kept samples:
- 8601 Six Forks Rd STE 160 — Non-Residential · Non-Residential · Building · Interior Alteration to existing suite. Occupancy remains the same. (non-residential class; alteration with scope)
- 3301 Terminal Dr STE 135 — Non-Residential · Non-Residential · Building · **Project Support Team** Interior alteration for new NC SBOI office in ex (non-residential class; restaurant/retail/hotel/office alteration)
- 900 Main Campus Dr 400 — Non-Residential · Non-Residential · Building · *PROJECT CONSIST OF 3 CASES*
Renovation of existing completed suite inclu (non-residential class; alteration with scope)
- 900 Main Campus Dr STE 500 — Non-Residential · Non-Residential · Building · *PROJECT CONSIST OF 3 CASES*Renovation of existing completed suite includ (non-residential class; alteration with scope)
- 900 Main Campus Dr STE 110 — Non-Residential · Non-Residential · Building · *PROJECT CONSIST OF 3 CASES*Renovation of existing completed suite includ (non-residential class; alteration with scope)
- 1324 St Albans Dr — Non-Residential · Non-Residential · Building · Installing 1 double sided foam column monument sign. No electricity (non-residential class; sign/facade/storefront)
- 2916 Hodge Rd — Non-Residential · Non-Residential · Building · Construction of a freestanding brick monument with sign for an HOA entran (non-residential class; sign/facade/storefront)
- 4121 Main At North Hills St STE 100 — Non-Residential · Non-Residential · Building · HSIPOP-175135-2026 Approximately 1,383 sf of interior demolition and tena (non-residential class; tenant fit-out)
- 7310 Brookside Heights Dr — Non-Residential · Non-Residential · Building · Construction of a freestanding monument with a sign at the HOA entrance (non-residential class; sign/facade/storefront)
- 7375 Banks Edge Blvd — Non-Residential · Non-Residential · Building · Construction of a freestanding monument with a sign for the HOA entrance. (non-residential class; sign/facade/storefront)

Top residential reasons/descriptions:

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 112× no relevant work scope
- 40× trade/maintenance only

## charlotte

Kept samples:
- 9515 POPLAR TERRACE DR, CHARLOTTE, NC 28223 — Commercial · Commercial · Land Development Construction Plan · UNC Charlotte Witherspoon Hall Renovation (commercial keyword; alteration with scope)
- 9530 BELLHAVEN BV, CHARLOTTE, NC 28214 — Commercial · Commercial · Land Development Construction Plan · Shuffletown Park Renovation Splashpad and Picnic Shelter (commercial keyword; alteration with scope)
- 7708 UNIVERSITY CITY BV, CHARLOTTE, NC 28213 — Commercial · Commercial · Land Development Construction Plan · University Hotel (commercial keyword; relevant scope keyword)
- 2101 CARMEL RD, CHARLOTTE, NC 28226 — Commercial · Commercial · Land Development Construction Plan · RTS Multi-purpose Building Addition (commercial keyword; addition)
- 400 E MARTIN LUTHER KING JR BV, #101, CHARLOTTE, NC 28202 — Commercial · Commercial · UDO Administration Pre-Submittal · NASCAR HALL OF FAME Signage (sign keyword; sign/facade/storefront)
- 8180 S TRYON ST, CHARLOTTE, NC 28273 — Commercial · Commercial · Land Development Construction Plan · Walmart #1464.247 - Proposed Building Addition (commercial keyword; addition)
- 2404 PLANTATION CENTER DR, CHARLOTTE, NC 28105 — Commercial · Commercial · Land Development Construction Plan · Room Build Out (commercial keyword; tenant fit-out)
- 6519 BROOKSHIRE BV, CHARLOTTE, NC 28216 — Commercial · Commercial · UDO Administration Pre-Submittal · Circle K HSD Addition (commercial keyword; addition)
- 3311 ST VARDELL LN, #R, CHARLOTTE, NC 28203 — Commercial · Commercial · UDO Administration Pre-Submittal · South End Business Park Redevelopment Signage (sign keyword; sign/facade/storefront)
- 9550 STATESVILLE RD, CHARLOTTE, NC 28269 — Commercial · Commercial · Land Development Construction Plan · James River Equipment Building addition (commercial keyword; addition)

Top residential reasons/descriptions:
- 5× residential beats commercial keywords
- 1× desc:Sardis Road Multi-Family
- 1× desc:Ryans Way Apartments RTAP
- 1× desc:Harwood Residential
- 1× desc:Adeline Single Family
- 1× desc:Newell Townhome RTAP

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 174× no relevant work scope
- 1× trade/maintenance only

> **Flag:** kept 14 (7.2%) — check field mapping / server-side filter.

## nashville

Kept samples:
- 3322 WEST END AVE 106 — Building Commercial - Rehab · Building Commercial - Rehab · Building Commercial - Rehab · Interior renovation of existin (commercial keyword; restaurant/retail/hotel/office alteration)
- 915 REP JOHN LEWIS WAY S 200 — Building Commercial - Tenant Finish Out · Building Commercial - Tenant Finish Out · Building Commercial - Tenant Finish  (tenant fit-out; restaurant/retail/hotel/office alteration)
- 1302 4TH AVE S — Building Commercial - Tenant Finish Out · Building Commercial - Tenant Finish Out · Building Commercial - Tenant Finish  (tenant fit-out; tenant fit-out)
- 1316 ADAMS ST 108 — Building Commercial - Shell · Building Commercial - Shell · Building Commercial - Shell · SHELL, WHITE BOX ONLY. To cond (tenant fit-out; tenant fit-out)
- 2800 OPRYLAND DR — Building Commercial - Rehab · Building Commercial - Rehab · Building Commercial - Rehab · Interior renovations to 4 exis (commercial keyword; restaurant/retail/hotel/office alteration)
- 614 18TH AVE N — Building Commercial - Rehab · Building Commercial - Rehab · Building Commercial - Rehab · Rehab space K25 for Hawaiian B (commercial keyword; relevant scope keyword)
- 3441 DICKERSON PIKE — Building Commercial - Rehab · Building Commercial - Rehab · Building Commercial - Rehab · In request for a Rehab Reno pe (commercial keyword; alteration with scope)
- 1622 CHURCH ST — Building Commercial - Rehab · Building Commercial - Rehab · Building Commercial - Rehab · to conduct renovations to repl (retail keyword; sign/facade/storefront)
- 9323 HIGHWAY 100 — Building Commercial - Rehab · Building Commercial - Rehab · Building Commercial - Rehab · To store cut stone on the subj (retail keyword; relevant scope keyword)
- 602 HILL AVE — Building Commercial - Rehab · Building Commercial - Rehab · Building Commercial - Rehab · To conduct interior renovation (sign keyword; sign/facade/storefront)

Top residential reasons/descriptions:
- 53× residential beats commercial keywords
- 8× desc:Initial tenant improvement to establish 3 bedroom, 3 bath si
- 8× desc:Initial tenant improvement to establish 2 bedroom, 2.5 bath 
- 4× desc:fire damage repair and rehab, Removing and replacing drywall
- 3× desc:To conduct new tenant build-out for 2500 BUENA VISTA APARTME
- 3× desc:Renovations of all interiors/exteriors.  Interior = like for
- 2× desc:Initial tenant improvement to establish 4 bedroom, 4 bath si
- 1× desc:To REPLACE ROOFING ONLY for existing BUILDING E, CARPORT (HI
- 1× desc:To REPLACE ROOFING ONLY for existing BUILDING A, CARPORT (HI
- 1× desc:To convert existing HOTEL/MOTEL TO APARTMENT BUILDING (MULTI

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 36× no relevant work scope
- 11× trade/maintenance only

## orlando

Kept samples:
- 6395 RALEIGH ST — Commercial · Commercial · Building Permit · PEXP - PIAGET ACADEMY (commercial keyword; alteration with scope)
- 11010 FLORIDA CROWN DR — Commercial · Commercial · Building Permit · HUMANA INC (commercial keyword; alteration with scope)
- 225 E ROBINSON ST — Commercial · Commercial · Building Permit · PEXPHW KITTLESON EXPN #355 (commercial keyword; alteration with scope)
- 6236 KINGSPOINTE PKWY — Commercial · Commercial · Building Permit · PEXP SEVEN SEAS PREP ACADEMY UNIT 1 (commercial keyword; alteration with scope)
- 4011 EDGEWATER DR — Commercial · Commercial · Building Permit · PEXP ST CHARLES BORROMEO CHURCH OFFICE RENO (commercial keyword; alteration with scope)
- 801 VASSAR ST — Commercial · Commercial · Building Permit · EVOLING SIGN (sign keyword; sign/facade/storefront)
- 4200 CONROY RD — Commercial · Commercial · Building Permit · PEXPMM JOHNSTON AND MURPHY #E123 (commercial keyword; alteration with scope)
- 2 S ORANGE AVE — Commercial · Commercial · Building Permit · CB'S FRESH AWNING (sign keyword; sign/facade/storefront)
- 9102 JEFF FUQUA BLVD — Commercial · Commercial · Building Permit · SPC: T-NT01319 - SODOUGH DETROIT PIZZA (commercial keyword; alteration with scope)
- 1621 N MILLS AVE — Commercial · Commercial · Building Permit · SOLIS (sign keyword; sign/facade/storefront)

Top residential reasons/descriptions:
- 1× residential beats commercial keywords
- 1× desc:PP - MARBELLA PARK APARTMENTS

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 44× no relevant work scope
- 10× trade/maintenance only

## tampa

Kept samples:
- 10721 Raulerson Ranch Rd — Commercial · Commercial · MODULAR BUILDING ADDITION (commercial keyword; addition)
- 10721 Raulerson Ranch Rd — Commercial · Commercial · MODULAR BUILDING ADDITION (commercial keyword; addition)
- 10302  TUSCANY RIDGE DR — Commercial · OTHER RETAIL/WHOLESALE · Commercial · CARWASH FALKENBURG (retail keyword; relevant scope keyword)
- 10601  SHELDON RD — Commercial · OTHER RETAIL/WHOLESALE · Commercial · WILD FORK FOODS WESTCHASE (retail keyword; relevant scope keyword)
- 7140 E DR MARTIN LUTHER KING JR BLVD — Commercial · OTHER RETAIL/WHOLESALE · Commercial · PENSKE TRUCK LEASING FACILITY (retail keyword; relevant scope keyword)
- 9948  CURRIE DAVIS DR — Commercial · OTHER RETAIL/WHOLESALE · Commercial · INTERIOR FINISH PERMIT (retail keyword; restaurant/retail/hotel/office alteration)
- 1118  BELL SHOALS RD — Commercial · OTHER RETAIL/WHOLESALE · Commercial · BELL SHOALS EXECUTIVE PARK (retail keyword; relevant scope keyword)
- 6912  ASPHALT AVE — Commercial · OTHER RETAIL/WHOLESALE · Commercial · ARCHIVE CORPORATION WAREHOUSE AD (retail keyword; relevant scope keyword)
- 11013 S US HIGHWAY 301 — Commercial · OTHER RETAIL/WHOLESALE · Commercial · RIVERVIEW ANIMAL HOSPITAL (retail keyword; relevant scope keyword)
- 6184 N US HIGHWAY 41 — Commercial · OTHER RETAIL/WHOLESALE · Commercial · STARBUCK-US 41 & APOLLO BEACG BL (retail keyword; relevant scope keyword)

Top residential reasons/descriptions:
- 63× residential beats commercial keywords
- 16× desc:ASBURY APARTMENTS
- 9× desc:GRAND CYPRESS APARTMENTS
- 7× desc:BRANDON PRESERVE APTS
- 7× desc:WATERSET MULI-FAMILY
- 7× desc:BIVONA APARTMENT
- 6× desc:MANGO TERRACE APARTMENTS
- 4× desc:IRONWOOD FLATS@BRANDON FLATS
- 3× desc:BUILDING PERMIT
- 1× desc:MANGO TERRACE APARTMENT

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 69× no relevant work scope
- 15× trade/maintenance only

## memphis

Kept samples:
- 545 S MAIN ST — CER · CER · CER · The property is an existing hotel that consists of 123 rooms including a bar/lounge, common areas, mee (commercial keyword; relevant scope keyword)
- 7515 CORPORATE CENTER DR — CER · CER · CER · We are requesting a Certificate of Occupancy for address 7515 Corporate Center Drive, Germantown, TN 3 (commercial keyword; certificate of occupancy)
- 1000 RIDGEWAY LOOP RD — Commercial · COM · COM · Alteration to existing space. (commercial keyword; alteration with scope)
- 2680 MOUNT MORIAH RD — Commercial · COM · COM · addition and renovation of existing automotive dealership Gossett Kia South (commercial keyword; addition)
- 4514 MILL BRANCH RD — CER · CER · CER · Application for a Certificate of Occupancy for Montes Market at 4514 Millbranch Road, Memphis, TN 3811 (retail keyword; certificate of occupancy)
- 804 S HIGHLAND ST — CER · CER · CER · Hello!

My name is Whitney Williams Willis, and I'm the Executive Director of My Town Miracles, a Me (sign keyword; certificate of occupancy)
- 6130 POPLAR AVE — Commercial · COM · COM · Tenant Improvement Project- Minor demolition of interior partitions and finishes. New interior  (tenant fit-out; tenant fit-out)
- 5101 WHEELIS DR — Commercial · COM · COM · Renovation to existing office space. Please refer to plans for details. (commercial keyword; alteration with scope)
- 358 N MAIN ST — CER · CER · CER · restaurant, RITA@358 N MAIN (commercial keyword; relevant scope keyword)
- 7990 HORIZON CENTER BLVD — CER · CER · CER · RESTAURANT (commercial keyword; relevant scope keyword)

Top residential reasons/descriptions:
- 90× residential keyword
- 44× homeowner work on dwelling
- 12× desc:Residential New Construction Single Family Attached

Same 
- 4× desc:New single-family dwelling, 1 story, 1 unit, 3 bedrooms / 2 
- 4× desc:Construction of a 4 bedroom 2 bath single family home
- 3× desc:Residential New Construction Single Family Attached

Same Pl
- 2× desc:Residential New Construction - New single-family residence p
- 2× desc:Like for like window replacement - replacing 7 windows
- 2× desc:New SFR Build
- 1× desc:Modifying 1.5 bath into 2 full size bath room. Converting 3 

Top unknown reasons/descriptions:
- 28× no use data
- 10× desc:Certificate of Occupancy for a change of ownership only.
- 1× desc:Ocupational License
- 1× desc:Tire Shop
- 1× desc:445131 - Convenience Retailers
- 1× desc:New tenant in existing space.
- 1× desc:Family home childcare for families in need of services in th
- 1× desc:Childcare Center
- 1× desc:This will be an eight bed, supportive living facility to hel
- 1× desc:HAIR BRAIDING SALON SETUP

Top not-relevant reasons:
- 15× no relevant work scope
- 5× trade/maintenance only

> **Flag:** kept 17 (8.5%) — check field mapping / server-side filter.

## pittsburgh

Kept samples:
- 2250 ROSWELL DR, Pittsburgh, PA 15205- — Commercial · Commercial · Building & Development Application · INTERIOR AND EXTERIOR ALTERATION FOR A PARTIAL CHANGE IN  (commercial keyword; addition)
- 2334 MAZETTE RD, Pittsburgh, PA 15205- — Commercial · Commercial · Building & Development Application · NON-STRUCTURAL INTERIOR DEMOLITION IN PREPARATION FOR FIT (tenant fit-out; addition)
- 441 SCHENLEY MANOR DR, Pittsburgh, PA 15201- — Commercial · Commercial · Building & Development Application · NO WORK - TEMPORARY PHASED OCCUPANCY ONLY PENDING COMPLET (commercial keyword; addition)
- 2032 SIDNEY ST, Pittsburgh, PA 15203- — Commercial · Commercial · Building & Development Application · CHANGE IN USE FROM COMMERCIAL MIXED USE TO SINGLE FAMILY  (mixed-use; addition)
- 116 ALLEGHENY CENTER Mall, Pittsburgh, PA 15212- — Commercial · Commercial · Building & Development Application · INTERIOR ALTERATION TO FIT OUT THE TENANT SPACE AS LABS W (tenant fit-out; addition)
- 1660 MURRAY AVE #44, Pittsburgh, PA 15217 — Commercial · Commercial · Building & Development Application (commercial keyword; addition)
- 3704 PENN AVE, Pittsburgh, PA 15201 — Commercial · Commercial · Building & Development Application (commercial keyword; addition)
- 27 BAILEY AVE, Pittsburgh, PA 15211- — Commercial · Commercial · BUILDING · REPAIR EXISTING ACCESSIBLE RAMP AND DECK (commercial keyword; addition)
- 420 SMITHFIELD ST, Pittsburgh, PA 15222- — Commercial · Commercial · Building & Development Application · ALTERATIONS TO EXISTING 1ST FLOOR TENANT SPACE AND RECONF (tenant fit-out; addition)
- 3030 JANE ST, Pittsburgh, PA 15203- — Commercial · Commercial · Building & Development Application · CHANGE THE OCCUPANCY OF TENANT SPACE TO BE USED AS COWORK (tenant fit-out; addition)

Top residential reasons/descriptions:
- 14× residential beats commercial keywords
- 1× desc:INTERIOR & EXTERIOR WORK FOR CHANGE OF USE. USE OF 1ST & 2ND
- 1× desc:INSTALLATION OF MONUMENT I.D. SIGN FOR APARTMENT/OFFICE BUIL
- 1× desc:*ZDR required. Email Paul C & copy KS. 
INTERIOR RECONFIGURA
- 1× desc:CONTRUCTION OF NEW 6 STORY APARTMENT BUILDING WITH INTEGRAL 
- 1× desc:INTERIOR ALTERATIONS TO EXISTING CONDOMINIUM DWELLING UNIT. 
- 1× desc:RENOVATIONS FOR A CHANGE OF USE FROM EXISTING BOILER PLANT T
- 1× desc:STRUCTURAL REPAIRS TO EXISTING 3 FAMILY DWELLING, INCLUDING 
- 1× desc:CONSTRUCTION OF A THREE-STORY APARTMENT BUILDING WITH SURFAC
- 1× desc:INTERIOR WORK, EXTERIOR, & CHANGE OF USE FOR EXISTING BUILDI

Top unknown reasons/descriptions:

Top not-relevant reasons:
- 3× trade/maintenance only
