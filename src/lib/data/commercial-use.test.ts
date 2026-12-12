import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyUse } from "./commercial-use";
import { isCommercialProject } from "@/lib/marketing/commercial";

describe("classifyUse", () => {
  it("drops blank / unknown", () => {
    const r = classifyUse({});
    assert.equal(r.keep, false);
    assert.equal(r.use, "unknown");
    assert.match(r.reason, /no use data/i);
  });

  it("drops single-family / duplex / condo", () => {
    for (const occupancy of [
      "Single Family Dwelling",
      "1-family",
      "Duplex",
      "Condo unit",
      "R-3",
    ]) {
      const r = classifyUse({ occupancy });
      assert.equal(r.keep, false, occupancy);
      assert.equal(r.use, "residential", occupancy);
    }
  });

  it("keeps retail / office / warehouse / sign / tenant fit-out", () => {
    const cases = [
      { description: "Retail storefront renovation", reason: /retail|commercial/i },
      { occupancy: "Office", reason: /commercial|keyword|use/i },
      { description: "Warehouse alteration", reason: /commercial|industrial/i },
      { permitType: "Sign", description: "Wall sign", reason: /sign/i },
      { description: "Tenant fit-out suite 200", reason: /tenant|fit/i },
    ];
    for (const c of cases) {
      const r = classifyUse(c);
      assert.equal(r.keep, true, JSON.stringify(c));
    }
  });

  it("keeps Home Depot and Warehouse as commercial (not false residential)", () => {
    const homeDepot = classifyUse({
      description: "Home Depot store alteration",
      occupancy: "Commercial",
    });
    assert.equal(homeDepot.keep, true);

    const warehouse = classifyUse({
      description: "Warehouse fire sprinkler",
      buildingType: "Industrial",
    });
    assert.equal(warehouse.keep, true);
  });

  it("explicit mixed-use keeps; residential+commercial otherwise drops", () => {
    const mixed = classifyUse({
      description: "Mixed-use — ground floor retail, residential above",
    });
    assert.equal(mixed.keep, true);
    assert.equal(mixed.use, "mixed");

    const beat = classifyUse({
      description: "Residential alteration — new commercial kitchen hood",
      permitType: "Alteration",
    });
    assert.equal(beat.keep, false);
    assert.equal(beat.use, "residential");
    assert.match(beat.reason, /residential beats/i);
  });

  it("Miami RESCOMM codes", () => {
    assert.equal(classifyUse({ occupancy: "C" }).keep, true);
    assert.equal(classifyUse({ occupancy: "R" }).keep, false);
  });

  it("use groups A/B/M keep; R-3 drops", () => {
    assert.equal(classifyUse({ useGroup: "B", occupancy: "B" }).keep, true);
    assert.equal(classifyUse({ useGroup: "M", occupancy: "M" }).keep, true);
    assert.equal(classifyUse({ occupancy: "R-3" }).keep, false);
  });

  it("keeps Non-Residential; Other/Other alone is unknown without commercial evidence", () => {
    assert.equal(
      classifyUse({ occupancy: "Non-Residential", permitType: "Building" }).keep,
      true,
    );
    assert.equal(
      classifyUse({ buildingType: "Other", occupancy: "Other" }).keep,
      false,
    );
    assert.equal(
      classifyUse({
        buildingType: "Other",
        occupancy: "Other",
        description: "Commercial tenant fit-out",
      }).keep,
      true,
    );
    assert.equal(
      classifyUse({ buildingType: "1 Family", occupancy: "1 Family" }).keep,
      false,
    );
  });

  it("keeps SF mixed use groups like R-2,B", () => {
    const r = classifyUse({ occupancy: "R-2,B", useGroup: "R-2,B" });
    assert.equal(r.keep, true);
    assert.equal(r.use, "mixed");
  });
});

describe("isCommercialProject wrapper", () => {
  it("is false for undefined/blank (no longer defaults to true)", () => {
    assert.equal(isCommercialProject(undefined, undefined, undefined), false);
    assert.equal(isCommercialProject(null, null, null), false);
    assert.equal(isCommercialProject("", "", ""), false);
  });

  it("keeps commercial job types", () => {
    assert.equal(isCommercialProject("Commercial", null, "Alteration"), true);
  });
});
