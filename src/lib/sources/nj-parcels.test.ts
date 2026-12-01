import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  njMunicipalityCodeCandidates,
  normalizeBlockLot,
  parcelCacheKey,
} from "./nj-parcels";
import { isNjDcaCommercialRow } from "./nj-dca";

describe("nj municipality codes (comu vs treasury)", () => {
  it("tries both comu and treasurycode, and zero-pads 3-digit codes", () => {
    // Real-ish Monmouth sample pattern from diagnose: treasury often differs.
    const codes = njMunicipalityCodeCandidates("1339", "0906");
    assert.deepEqual(codes, ["1339", "0906"]);
  });

  it("pads 3-digit comu to 4 digits for PCL_MUN", () => {
    const codes = njMunicipalityCodeCandidates("206", null);
    assert.ok(codes.includes("206"));
    assert.ok(codes.includes("0206"));
  });

  it("builds stable cache keys with normalized block/lot", () => {
    assert.equal(normalizeBlockLot("001.01"), "1.01");
    assert.equal(normalizeBlockLot("6  01"), "6.01");
    assert.equal(
      parcelCacheKey("0206", "001", "6 01"),
      "0206_1_6.01",
    );
  });
});

describe("isNjDcaCommercialRow", () => {
  it("keeps non-residential letter groups and mixed use", () => {
    assert.equal(
      isNjDcaCommercialRow({ usegroup: "B", usegroupdesc: "Business" }),
      true,
    );
    assert.equal(
      isNjDcaCommercialRow({
        usegroup: "M",
        usegroupdesc: "Mercantile",
      }),
      true,
    );
    assert.equal(
      isNjDcaCommercialRow({
        usegroup: "R-2",
        usegroupdesc: "Mixed Use Residential/Commercial",
      }),
      true,
    );
  });

  it("drops R-3 / R-4 and one-/two-family", () => {
    assert.equal(
      isNjDcaCommercialRow({ usegroup: "R-3", usegroupdesc: "Residential" }),
      false,
    );
    assert.equal(
      isNjDcaCommercialRow({
        usegroup: "R-4",
        usegroupdesc: "Residential",
      }),
      false,
    );
    assert.equal(
      isNjDcaCommercialRow({
        usegroup: "R-5",
        usegroupdesc: "One Family Dwelling",
      }),
      false,
    );
  });
});
