import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertStandardProject,
  formatSourceLine,
  normalizeAddress,
  normalizeDate,
  normalizeMoney,
  normalizeOccupancy,
  normalizePermitType,
  normalizeProjects,
  normalizeStatus,
} from "./standard";
import type { RawCityPermit } from "@/lib/cities/score-permits";

describe("standard normalizers", () => {
  it("normalizes dates to ISO", () => {
    const iso = normalizeDate("2026-03-17T04:00:00Z");
    assert.ok(iso);
    assert.match(iso!, /^2026-03-17/);
    const mdy = normalizeDate("11/30/2026");
    assert.ok(mdy);
    assert.match(mdy!, /^2026-11-30/);
  });

  it("normalizes money", () => {
    assert.equal(normalizeMoney("$1,250,000"), 1250000);
    assert.equal(normalizeMoney(42000), 42000);
    assert.equal(normalizeMoney("n/a"), null);
  });

  it("title-cases addresses and strips suites", () => {
    assert.equal(
      normalizeAddress("123 MAIN ST SUITE 400"),
      "123 Main St",
    );
    assert.equal(normalizeAddress("  45 w 63rd avenue, unit 2B  "), "45 W 63rd Avenue");
  });

  it("maps occupancy / permit type / status enums", () => {
    assert.equal(normalizeOccupancy("Business / Mercantile"), "commercial");
    assert.equal(normalizeOccupancy("R-3 One Family"), "residential");
    assert.equal(normalizePermitType("New Building"), "new_construction");
    assert.equal(normalizePermitType("Tenant Fit-Out"), "tenant_fit_out");
    assert.equal(normalizeStatus("Permit Issued"), "issued");
    assert.equal(normalizeStatus("Final"), "final");
  });

  it("formatSourceLine includes permit month/year", () => {
    const line = formatSourceLine({
      sourceDataset: "nj-dca-w9se-dmra",
      permitIssuedAt: "2026-10-05T00:00:00.000Z",
    });
    assert.match(line, /NJ DCA/);
    assert.match(line, /permit issued Oct 2026/);
  });
});

describe("normalizeProjects", () => {
  it("drops missing address and out-of-bounds coords", () => {
    const permits: RawCityPermit[] = [
      {
        id: "ok",
        address: "100 MAIN STREET",
        latitude: 40.89,
        longitude: -74.07,
        filingDate: "2026-10-01",
        permitType: "Alteration",
        status: "Issued",
        occupancy: "Business",
        estimatedJobCost: 250000,
        sourceDataset: "nj-dca-w9se-dmra",
        description: "Interior alteration",
      },
      {
        id: "no-addr",
        address: "",
        latitude: 40.89,
        longitude: -74.07,
        sourceDataset: "nj-dca-w9se-dmra",
      },
      {
        id: "oob",
        address: "1 Fake St",
        latitude: 10,
        longitude: 10,
        sourceDataset: "nj-dca-w9se-dmra",
      },
    ];
    const { permits: out, dropped, standards } = normalizeProjects(
      "bergen",
      permits,
      { dataAsOf: "2026-11-01" },
    );
    assert.equal(out.length, 1);
    assert.equal(out[0]!.address, "100 Main Street");
    assert.equal(dropped.missing_address, 1);
    assert.equal(dropped.out_of_bounds, 1);
    assert.equal(standards.length, 1);
    assertStandardProject(standards[0]!);
    assert.equal(standards[0]!.dataAsOf, "2026-11-01");
  });

  it("drops residential and unknown use", () => {
    const permits: RawCityPermit[] = [
      {
        id: "retail",
        address: "200 BROAD STREET",
        latitude: 40.89,
        longitude: -74.07,
        occupancy: "Commercial",
        description: "Retail fit-out",
        sourceDataset: "nj-dca-w9se-dmra",
      },
      {
        id: "sfh",
        address: "12 OAK LANE",
        latitude: 40.89,
        longitude: -74.07,
        occupancy: "1-family",
        description: "Deck",
        sourceDataset: "nj-dca-w9se-dmra",
      },
      {
        id: "unk",
        address: "9 MYSTERY RD",
        latitude: 40.89,
        longitude: -74.07,
        description: "General work",
        sourceDataset: "nj-dca-w9se-dmra",
      },
    ];
    const { permits: out, dropped } = normalizeProjects("bergen", permits);
    assert.equal(out.length, 1);
    assert.equal(out[0]!.id, "retail");
    assert.equal(dropped.residential, 1);
    assert.equal(dropped.unknown_use, 1);
  });
});
