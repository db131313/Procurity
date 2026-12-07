import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cityCodesForSelection,
  formatCitySelection,
  locationTriggerLabel,
  parseCitySelection,
  pickerCitiesByState,
  servedCitiesByState,
  STATE_NAMES,
  type PickerListCity,
} from "./location-picker";
import { PICKER_CITIES } from "./picker";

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

  it("shows Nassau/Suffolk/Westchester/Stamford as Coming soon until live", () => {
    const staticServed = new Set(
      PICKER_CITIES.filter((c) => c.served).map((c) => c.id),
    );
    const groups = pickerCitiesByState(staticServed);
    const ny = groups.find((g) => g.state === "NY");
    const ct = groups.find((g) => g.state === "CT");
    assert.ok(ny);
    assert.ok(ct);
    const byId = new Map(ny!.cities.map((c) => [c.id, c] as const));
    for (const id of ["nassau", "suffolk", "westchester"]) {
      const found: PickerListCity | undefined = byId.get(id);
      assert.ok(found, `missing ${id}`);
      assert.equal(found.live, false);
      assert.ok(found.comingSoonReason);
    }
    const stamford: PickerListCity | undefined = ct!.cities.find(
      (c) => c.id === "fairfield_ct",
    );
    assert.ok(stamford);
    assert.equal(stamford.live, false);
  });

  it("selecting NYC then Newark then Nassau (mocked live) keeps prior ids", () => {
    const live = new Set(["nyc", "hudson", "nassau"]);
    assert.deepEqual(parseCitySelection("nyc", live), ["nyc"]);
    assert.deepEqual(parseCitySelection("nyc,hudson", live), ["nyc", "hudson"]);
    assert.deepEqual(parseCitySelection("nyc,hudson,nassau", live), [
      "nyc",
      "hudson",
      "nassau",
    ]);
    // Unserved id in cookie is ignored without resetting the others
    assert.deepEqual(
      parseCitySelection("nyc,hudson,rockland,nassau", live),
      ["nyc", "hudson", "nassau"],
    );
  });

  it("empty / failed status falls back to static served list", () => {
    const groups = pickerCitiesByState();
    assert.ok(groups.length > 0);
    assert.ok(groups.some((g) => g.cities.some((c) => c.id === "nyc" && c.live)));
  });
});
