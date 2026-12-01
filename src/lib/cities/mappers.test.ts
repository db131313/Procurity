import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapAustinRow,
  mapNewOrleansRow,
  mapPhiladelphiaCartoRow,
  mapPortlandFeature,
  mapVancouverRecord,
} from "./fetch";

describe("city permit mappers", () => {
  it("maps Austin commercial rows with coordinates", () => {
    const p = mapAustinRow({
      permit_number: "2026-154242 BP",
      permit_location: "123 Main St",
      latitude: 30.27,
      longitude: -97.74,
      issue_date: "2026-11-30T00:00:00.000",
      description: "Re-roof existing commercial property",
      work_class: "Remodel",
      permit_class_mapped: "Commercial",
      permit_type_desc: "Building Permit",
      total_job_valuation: "50000",
    });
    assert.ok(p);
    assert.equal(p!.latitude, 30.27);
    assert.equal(p!.sourceDataset, "austin-issued-construction-permits");
  });

  it("maps Vancouver ODS records and labels CAD", () => {
    const p = mapVancouverRecord({
      permitnumber: "BP-2026-02467",
      address: "127 W 63RD AVENUE, Vancouver, BC V5X 2H7",
      issuedate: "2026-11-27",
      projectvalue: "250000",
      typeofwork: "Addition / Alteration",
      propertyuse: ["Office Uses"],
      geo_point_2d: { lat: 49.2134, lon: -123.1087 },
    });
    assert.ok(p);
    assert.match(p!.description || "", /CAD/);
    assert.equal(p!.longitude, -123.1087);
  });

  it("maps Philadelphia CARTO rows", () => {
    const p = mapPhiladelphiaCartoRow({
      permitnumber: "FP-2025-002486",
      address: "1714 CHERRY ST",
      commercialorresidential: "Commercial",
      typeofwork: "Alterations",
      permitissuedate: "2026-03-17T04:00:00Z",
      lat: 39.9559,
      lng: -75.1683,
    });
    assert.ok(p);
    assert.equal(p!.borough, "Philadelphia");
  });

  it("maps New Orleans location_1 rows", () => {
    const p = mapNewOrleansRow({
      numstring: "26-04401-RNVN",
      address: "544 Bourbon St",
      landuse: "Business Use",
      type: "Renovation (Non-Structural)",
      issuedate: "2026-11-25T14:16:26.000",
      constrval: "20989.0",
      location_1: {
        latitude: "29.9584",
        longitude: "-90.0644",
      },
    });
    assert.ok(p);
    assert.equal(p!.latitude, 29.9584);
  });

  it("maps Portland ArcGIS commercial features", () => {
    const p = mapPortlandFeature({
      attributes: {
        APPLICATION: "2026-086777-000-00-CO",
        HOUSE: "10625",
        DIRECTION: "SW",
        PROPSTREET: "35TH",
        STREETTYPE: "AVE",
        PERMIT: "Commercial Building Permit",
        TYPE: "Assembly",
        STATUS: "Under Review",
        ISSUED: 1795633873000,
      },
      geometry: { x: -122.7153, y: 45.4492 },
    });
    assert.ok(p);
    assert.match(p!.address, /10625/);
    assert.equal(p!.sourceDataset, "portland-bds-permit");
  });
});
