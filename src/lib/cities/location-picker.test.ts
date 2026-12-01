import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cityCodesForSelection,
  formatCitySelection,
  locationTriggerLabel,
  parseCitySelection,
  servedCitiesByState,
  STATE_NAMES,
} from "./location-picker";

describe("location picker helpers", () => {
  it("orders states alphabetically by full name", () => {
    const groups = servedCitiesByState();
    const names = groups.map((g) => g.stateName);
    const sorted = names.slice().sort((a, b) => a.localeCompare(b));
    assert.deepEqual(names, sorted);
    assert.ok(names.includes(STATE_NAMES.NJ));
    assert.ok(names.includes(STATE_NAMES.BC));
  });

  it("single-area states have one city (no multi chevron needed)", () => {
    const groups = servedCitiesByState();
    const il = groups.find((g) => g.state === "IL");
    assert.ok(il);
    assert.equal(il!.cities.length, 1);
    assert.equal(il!.cities[0]!.id, "chicago");
  });

  it("multi-area states include New Jersey counties", () => {
    const nj = servedCitiesByState().find((g) => g.state === "NJ");
    assert.ok(nj);
    assert.ok(nj!.cities.length >= 2);
    assert.ok(nj!.cities.some((c) => c.id === "bergen"));
  });

  it("cookie round-trips a list and accepts legacy single values", () => {
    assert.deepEqual(parseCitySelection("bergen"), ["bergen"]);
    assert.deepEqual(parseCitySelection("bergen,hudson,essex_nj"), [
      "bergen",
      "hudson",
      "essex_nj",
    ]);
    assert.equal(
      formatCitySelection(["bergen", "hudson"]),
      "bergen,hudson",
    );
    assert.deepEqual(cityCodesForSelection(["bergen", "hudson"]), [
      "bergen",
      "hudson",
    ]);
  });

  it("trigger labels cover one / multi / same-state cases", () => {
    assert.equal(locationTriggerLabel(["bergen"]), "Bergen");
    assert.equal(locationTriggerLabel(["chicago", "boston"]), "2 areas");
    const njLabel = locationTriggerLabel([
      "bergen",
      "hudson",
      "morris",
      "somerset",
      "monmouth",
    ]);
    assert.equal(njLabel, "New Jersey (5)");
  });
});
