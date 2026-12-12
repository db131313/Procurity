import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapBaltimoreFeature,
  mapCharlotteFeature,
  mapDurhamFeature,
  mapMemphisFeature,
  mapNashvilleFeature,
  mapOrlandoRow,
  mapPittsburghRow,
  mapRaleighFeature,
  mapTampaFeature,
  mapWashingtonDcFeature,
} from "./east-mappers";
import type { ArcGisFeature } from "./fetch";

describe("east city mappers", () => {
  it("maps Washington DC DCRA feature", () => {
    const f: ArcGisFeature = {
      attributes: {
        PERMIT_ID: "G1",
        FULL_ADDRESS: "1600 PENNSYLVANIA AVE NW",
        LATITUDE: 38.8977,
        LONGITUDE: -77.0365,
        PERMIT_TYPE_NAME: "CONSTRUCTION",
        PERMIT_SUBTYPE_NAME: "NEW BUILDING",
        APPLICATION_STATUS_NAME: "ISSUED",
        ISSUE_DATE: Date.now(),
        ZONING: "C-2",
        DESC_OF_WORK: "New commercial building",
        ZIPCODE: "20500",
      },
      geometry: { x: -77.0365, y: 38.8977 },
    };
    const p = mapWashingtonDcFeature(f);
    assert.ok(p);
    assert.match(p!.id, /dc-/);
    assert.equal(p!.sourceDataset, "dc-dcra-building-permits");
  });

  it("maps Baltimore commercial feature", () => {
    const p = mapBaltimoreFeature({
      attributes: {
        CaseNumber: "BCCM-1",
        Address: "401 W REDWOOD ST",
        ProposedUse: "Commercial",
        ExistingUse: "Commercial",
        Cost: 50000,
        IssuedDate: Date.now(),
        Description: "Alteration",
      },
      geometry: { x: -76.62, y: 39.29 },
    });
    assert.ok(p);
    assert.equal(p!.occupancy, "Commercial");
  });

  it("maps Durham / Raleigh / Nashville / Tampa / Memphis", () => {
    assert.ok(
      mapDurhamFeature({
        attributes: {
          Permit_ID: "D1",
          SiteAdd: "100 MAIN ST",
          P_Type: "BI_BLD",
          P_Descript: "Commercial tenant fit-out retail suite",
          P_Status: "ISS",
          P_Activity: "NEW",
        },
        geometry: { x: -78.9, y: 35.99 },
      }),
    );
    assert.ok(
      mapRaleighFeature({
        attributes: {
          permitnum: "R1",
          originaladdress1: "100 Fayetteville St",
          latitude_perm: 35.78,
          longitude_perm: -78.64,
          permitclassmapped: "Non-Residential",
          permittypemapped: "Building",
          issueddate: Date.now(),
        },
      }),
    );
    assert.ok(
      mapNashvilleFeature({
        attributes: {
          Permit__: "2026",
          Address: "100 Broadway",
          Lat: 36.16,
          Lon: -86.78,
          Permit_Type_Description: "Building Commercial - New",
          Date_Issued: Date.now(),
          Const_Cost: 1_000_000,
        },
      }),
    );
    assert.ok(
      mapTampaFeature({
        attributes: {
          PERMIT__: "CM1",
          ADDRESS: "100 Kennedy",
          PERMIT_TYPE: "Commercial",
          Issued: Date.now(),
          STATUS_1: "ISSUED",
        },
        geometry: { x: -82.46, y: 27.95 },
      }),
    );
    assert.ok(
      mapMemphisFeature({
        attributes: {
          Record_ID: "COM-1",
          Address: "100 Beale",
          Latitude: 35.15,
          Longitude: -90.05,
          Sub_Type: "Commercial",
          Issued_Date: Date.now(),
          Valuation: 250000,
        },
      }),
    );
  });

  it("maps Charlotte polygon centroid", () => {
    const p = mapCharlotteFeature({
      attributes: {
        ProjectNumber: "LDC-1",
        Address: "100 Trade St",
        ProjectType: "Commercial",
        Category: "Active",
        Status: "Approved",
        OpenDate: Date.now(),
      },
      geometry: {
        // @ts-expect-error rings on polygon layers
        rings: [
          [
            [-80.84, 35.23],
            [-80.83, 35.23],
            [-80.83, 35.24],
            [-80.84, 35.23],
          ],
        ],
      },
    });
    assert.ok(p);
    assert.ok(p!.latitude > 35 && p!.longitude < -80);
  });

  it("maps Orlando Socrata + Pittsburgh CKAN rows", () => {
    assert.ok(
      mapOrlandoRow({
        permit_number: "BLD1",
        permit_address: "100 Orange Ave",
        application_type: "Building Permit",
        plan_review_type: "Commercial",
        issue_permit_date: "2026-01-01T00:00:00.000",
        location: { coordinates: [-81.38, 28.54], type: "Point" },
      }),
    );
    assert.ok(
      mapPittsburghRow({
        permit_id: "BP-1",
        address: "100 Market St",
        latitude: 40.44,
        longitude: -80.0,
        permit_type: "BUILDING",
        commercial_or_residential: "Commercial",
        issue_date: "2026-01-01",
        total_project_value: 100000,
      }),
    );
  });
});
