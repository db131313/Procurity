import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allocateCityQuotas,
  thinPinsByGrid,
  PIN_CITY_QUOTA_FLOOR,
} from "./pin-fairness";
import { applyFairSelection } from "./pins";

describe("allocateCityQuotas", () => {
  it("never starves small cities when NYC dominates the bbox", () => {
    const quotas = allocateCityQuotas(
      [
        { city: "nyc", count: 2500 },
        { city: "nassau", count: 40 },
        { city: "westchester", count: 40 },
      ],
      2000,
    );
    assert.equal(quotas.get("nassau"), 40);
    assert.equal(quotas.get("westchester"), 40);
    assert.ok((quotas.get("nyc") ?? 0) <= 2000 - 80);
    const sum = [...quotas.values()].reduce((s, v) => s + v, 0);
    assert.ok(sum <= 2000);
  });

  it("keeps total at or under the limit", () => {
    const quotas = allocateCityQuotas(
      [
        { city: "a", count: 800 },
        { city: "b", count: 800 },
        { city: "c", count: 800 },
        { city: "d", count: 800 },
      ],
      2000,
    );
    const sum = [...quotas.values()].reduce((s, v) => s + v, 0);
    assert.ok(sum <= 2000);
    for (const q of quotas.values()) assert.ok(q >= 1);
  });

  it("single city gets the full limit capped by count", () => {
    const quotas = allocateCityQuotas([{ city: "nyc", count: 500 }], 2000);
    assert.equal(quotas.get("nyc"), 500);
  });

  it("uses the 150 floor when proportional share is tiny", () => {
    const quotas = allocateCityQuotas(
      [
        { city: "nyc", count: 1900 },
        { city: "fairfield_ct", count: 200 },
      ],
      2000,
    );
    // 200 < 150? No — count is 200 so floor can be 150 but capped at 200
    assert.ok((quotas.get("fairfield_ct") ?? 0) >= Math.min(200, PIN_CITY_QUOTA_FLOOR));
  });
});

describe("thinPinsByGrid", () => {
  it("keeps spatially diverse pins before stacking hot scores", () => {
    const pins = [];
    for (let i = 0; i < 20; i++) {
      pins.push({
        id: `hot-${i}`,
        latitude: 40.75,
        longitude: -73.98,
        score: 99 - i * 0.01,
      });
    }
    pins.push({
      id: "far",
      latitude: 40.85,
      longitude: -73.5,
      score: 50,
    });
    const picked = thinPinsByGrid(pins, 5);
    assert.equal(picked.length, 5);
    assert.ok(picked.some((p) => p.id === "far"));
  });
});

describe("fair selection integration", () => {
  it("returns >=30 Nassau and Westchester pins under a metro-wide cap", () => {
    const pins = [];
    for (let i = 0; i < 2500; i++) {
      pins.push({
        id: `nyc-${i}`,
        city: "nyc",
        latitude: 40.7 + (i % 100) * 0.001,
        longitude: -74.0 + Math.floor(i / 100) * 0.001,
        score: 90 + (i % 10),
        scoreConfidence: "high" as const,
        tradeScores: {
          signage: 90,
          lighting: 90,
          glass: 90,
          security: 90,
          flooring: 90,
        },
        address: `${i} Broadway`,
        estValueLow: 0,
        estValueHigh: 0,
        buyingWindowEstimate: "",
        phase: "foundation_structure" as const,
        borough: null,
        updatedAt: new Date().toISOString(),
        zip: null,
      });
    }
    for (let i = 0; i < 40; i++) {
      pins.push({
        id: `na-${i}`,
        city: "nassau",
        latitude: 40.7 + i * 0.01,
        longitude: -73.6,
        score: 20 + i,
        scoreConfidence: "low" as const,
        tradeScores: {
          signage: 20,
          lighting: 20,
          glass: 20,
          security: 20,
          flooring: 20,
        },
        address: `${i} Park`,
        estValueLow: 0,
        estValueHigh: 0,
        buyingWindowEstimate: "",
        phase: "pre_construction" as const,
        borough: null,
        updatedAt: new Date().toISOString(),
        zip: null,
      });
      pins.push({
        id: `we-${i}`,
        city: "westchester",
        latitude: 41.0 + i * 0.01,
        longitude: -73.8,
        score: 15 + i,
        scoreConfidence: "low" as const,
        tradeScores: {
          signage: 15,
          lighting: 15,
          glass: 15,
          security: 15,
          flooring: 15,
        },
        address: `${i} Main`,
        estValueLow: 0,
        estValueHigh: 0,
        buyingWindowEstimate: "",
        phase: "pre_construction" as const,
        borough: null,
        updatedAt: new Date().toISOString(),
        zip: null,
      });
    }

    const result = applyFairSelection(pins, 2000);
    assert.ok(result.byCity.nassau);
    assert.ok(result.byCity.westchester);
    assert.ok(
      result.byCity.nassau!.returned >= 30,
      `nassau returned ${result.byCity.nassau!.returned}`,
    );
    assert.ok(
      result.byCity.westchester!.returned >= 30,
      `westchester returned ${result.byCity.westchester!.returned}`,
    );
    assert.ok(result.pins.length <= 2000);
    assert.equal(result.totalMatched, 2580);
  });
});
