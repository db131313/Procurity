/**
 * Contract test: every adapter mapper fixture must satisfy StandardProject
 * after normalizeProjects. New adapters that fail cannot merge.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapAustinRow,
  mapBostonRow,
  mapChicagoRow,
  mapFortWorthFeature,
  mapLaRow,
  mapMiamiDadeFeature,
  mapNewOrleansRow,
  mapPhiladelphiaCartoRow,
  mapPortlandFeature,
  mapSanFranciscoRow,
  mapSeattleRow,
  mapVancouverRecord,
} from "@/lib/cities/fetch";
import { mapNjDcaJoined } from "@/lib/sources/nj-dca";
import {
  assertStandardProject,
  normalizeProjects,
} from "@/lib/data/standard";
import type { CityCode } from "@/lib/db/types";
import type { RawCityPermit } from "@/lib/cities/score-permits";

type Case = {
  city: CityCode;
  label: string;
  permits: Array<RawCityPermit | null>;
};

const CASES: Case[] = [
  {
    city: "chicago",
    label: "chicago",
    permits: [
      mapChicagoRow({
        id: "chi-1",
        permit_: "B2026-001",
        street_number: "100",
        street_direction: "N",
        street_name: "STATE",
        suffix: "ST",
        latitude: "41.88",
        longitude: "-87.63",
        issue_date: "2026-11-01T00:00:00.000",
        work_description: "Office interior remodeling",
        permit_type: "PERMIT - RENOVATION/ALTERATION",
        work_type: "COMMERCIAL",
        reported_cost: "150000",
        permit_status: "Issued",
      }),
    ],
  },
  {
    city: "los_angeles",
    label: "los_angeles",
    permits: [
      mapLaRow({
        pcis_permit: "24010-10000-00001",
        address_start: "200",
        street_direction: "S",
        street_name: "SPRING",
        street_suffix: "ST",
        issue_date: "2026-10-15T00:00:00.000",
        work_description: "Tenant improvement",
        permit_type: "Bldg-Alter/Repair",
        permit_sub_type: "Commercial",
        valuation: "88000",
        location_1: { type: "Point", coordinates: [-118.25, 34.05] },
      }),
    ],
  },
  {
    city: "san_francisco",
    label: "san_francisco",
    permits: [
      mapSanFranciscoRow({
        permit_number: "202611011234",
        street_number: "1",
        street_name: "MARKET",
        street_suffix: "ST",
        filed_date: "2026-11-01T00:00:00.000",
        description: "Office remodel",
        permit_type_definition: "alterations",
        status: "issued",
        estimated_cost: "200000",
        location: { coordinates: [-122.4, 37.79], type: "Point" },
      }),
    ],
  },
  {
    city: "boston",
    label: "boston",
    permits: [
      mapBostonRow({
        permitnumber: "A1000001",
        address: "100 Federal St",
        issued_date: "2026-11-02",
        description: "Commercial interior renovation",
        worktype: "RENOVATION",
        occupancytype: "Comm",
        declared_valuation: "120000",
        y_latitude: 42.35,
        x_longitude: -71.05,
      }),
    ],
  },
  {
    city: "seattle",
    label: "seattle",
    permits: [
      mapSeattleRow({
        permitnum: "6612345",
        originaladdress1: "400 Pine St",
        latitude: "47.61",
        longitude: "-122.33",
        issueddate: "2026-11-03T00:00:00.000",
        description: "Commercial alteration",
        permitclass: "Commercial",
        statuscurrent: "Issued",
        estprojectcost: "95000",
      }),
    ],
  },
  {
    city: "fort_worth",
    label: "fort_worth",
    permits: [
      mapFortWorthFeature({
        attributes: {
          Permit_No: "PB26-01234",
          Address: "200 Main St",
          Latitude: 32.75,
          Longitude: -97.33,
          File_Date: Date.UTC(2026, 10, 1),
          B1_WORK_DESC: "Office build-out",
          Permit_Type: "Building",
          JobValue: 175000,
          Current_Status: "Issued",
        },
        geometry: { x: -97.33, y: 32.75 },
      }),
    ],
  },
  {
    city: "miami_dade",
    label: "miami_dade",
    permits: [
      mapMiamiDadeFeature({
        attributes: {
          PROCNUM: "C2026-001",
          ADDRESS: "100 Biscayne Blvd",
          ISSUDATE: Date.UTC(2026, 9, 20),
          TYPE: "Building",
          DESC1: "Alteration",
          BPSTATUS: "A",
          RESCOMM: "C",
        },
        geometry: { x: -80.19, y: 25.78 },
      }),
    ],
  },
  {
    city: "austin",
    label: "austin",
    permits: [
      mapAustinRow({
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
      }),
    ],
  },
  {
    city: "vancouver",
    label: "vancouver",
    permits: [
      mapVancouverRecord({
        permitnumber: "BP-2026-02467",
        address: "127 W 63RD AVENUE, Vancouver, BC V5X 2H7",
        issuedate: "2026-11-27",
        projectvalue: "250000",
        typeofwork: "Addition / Alteration",
        propertyuse: ["Office Uses"],
        geo_point_2d: { lat: 49.2134, lon: -123.1087 },
      }),
    ],
  },
  {
    city: "philadelphia",
    label: "philadelphia",
    permits: [
      mapPhiladelphiaCartoRow({
        permitnumber: "FP-2025-002486",
        address: "1714 CHERRY ST",
        commercialorresidential: "Commercial",
        typeofwork: "Alterations",
        permitissuedate: "2026-03-17T04:00:00Z",
        lat: 39.9559,
        lng: -75.1683,
      }),
    ],
  },
  {
    city: "new_orleans",
    label: "new_orleans",
    permits: [
      mapNewOrleansRow({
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
      }),
    ],
  },
  {
    city: "portland",
    label: "portland",
    permits: [
      mapPortlandFeature({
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
      }),
    ],
  },
  {
    city: "bergen",
    label: "nj-dca",
    permits: [
      mapNjDcaJoined(
        {
          row: {
            pk: "nj-1",
            permitdate: "2026-10-12",
            permittypedesc: "Alteration",
            usegroupdesc: "Business",
            usegroup: "B",
            constcost: "220000",
            permitstatusdesc: "Issued",
            muniname: "Hackensack",
            county: "BERGEN",
          },
          address: "200 MAIN ST",
          lat: 40.8859,
          lng: -74.0435,
        },
        "bergen",
      ),
    ],
  },
];

describe("standard contract — adapter fixtures", () => {
  for (const c of CASES) {
    it(`${c.label} mapper → StandardProject`, () => {
      const raw = c.permits.filter((p): p is RawCityPermit => p != null);
      assert.ok(raw.length > 0, `${c.label}: mapper returned null`);
      const { standards, dropped, permits } = normalizeProjects(c.city, raw, {
        dataAsOf: "2026-11-30",
      });
      assert.equal(
        Object.values(dropped).reduce((a, b) => a + (b ?? 0), 0),
        0,
        `${c.label} unexpected drops ${JSON.stringify(dropped)}`,
      );
      assert.equal(permits.length, raw.length);
      assert.ok(standards.length >= 1);
      for (const s of standards) assertStandardProject(s);
    });
  }
});
