import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyLicenceTier,
  scoreHistogram,
  scoreSignalProject,
  signalPhaseFromLicenceAge,
} from "./signal";

const NOW = new Date("2026-12-12T12:00:00.000Z");

function daysAgoIso(days: number): string {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

describe("signalPhaseFromLicenceAge", () => {
  it("maps age bands to phases and drops >180d", () => {
    assert.equal(signalPhaseFromLicenceAge(daysAgoIso(0), NOW)?.phase, "sign_ready");
    assert.equal(signalPhaseFromLicenceAge(daysAgoIso(30), NOW)?.phase, "sign_ready");
    assert.equal(
      signalPhaseFromLicenceAge(daysAgoIso(31), NOW)?.phase,
      "interior_finishing",
    );
    assert.equal(
      signalPhaseFromLicenceAge(daysAgoIso(90), NOW)?.phase,
      "interior_finishing",
    );
    assert.equal(signalPhaseFromLicenceAge(daysAgoIso(91), NOW)?.phase, "mep");
    assert.equal(signalPhaseFromLicenceAge(daysAgoIso(180), NOW)?.phase, "mep");
    assert.equal(signalPhaseFromLicenceAge(daysAgoIso(181), NOW), null);
    assert.equal(signalPhaseFromLicenceAge(null, NOW), null);
  });
});

describe("classifyLicenceTier", () => {
  it("ranks on-prem food/drink above off-prem above other", () => {
    assert.equal(classifyLicenceTier("Restaurant Wine"), "on_prem_food_drink");
    assert.equal(classifyLicenceTier("Tavern"), "on_prem_food_drink");
    assert.equal(classifyLicenceTier("Liquor Store"), "off_prem");
    assert.equal(classifyLicenceTier("Wine Store"), "off_prem");
    assert.equal(classifyLicenceTier("Wholesale"), "other");
  });
});

describe("scoreSignalProject", () => {
  it("scores fresh on-prem restaurant at 90+", () => {
    const r = scoreSignalProject({
      issuedAt: daysAgoIso(5),
      licenceDescription: "Restaurant",
      hasCommercialParcelMatch: true,
      now: NOW,
    });
    assert.equal(r.droppedStale, false);
    if (r.droppedStale) return;
    assert.equal(r.phase, "sign_ready");
    assert.ok(r.score >= 90, `expected 90+ got ${r.score}`);
    assert.equal(r.scoreConfidence, "medium");
  });

  it("caps at 89 when not fresh on-prem restaurant/bar", () => {
    const offPrem = scoreSignalProject({
      issuedAt: daysAgoIso(5),
      licenceDescription: "Liquor Store",
      now: NOW,
    });
    assert.equal(offPrem.droppedStale, false);
    if (!offPrem.droppedStale) {
      assert.ok(offPrem.score <= 89, `cap failed: ${offPrem.score}`);
    }

    const older = scoreSignalProject({
      issuedAt: daysAgoIso(45),
      licenceDescription: "Restaurant",
      now: NOW,
    });
    assert.equal(older.droppedStale, false);
    if (!older.droppedStale) {
      assert.equal(older.phase, "interior_finishing");
      assert.ok(older.score <= 89, `cap failed: ${older.score}`);
    }
  });

  it("drops stale licences", () => {
    const r = scoreSignalProject({
      issuedAt: daysAgoIso(200),
      licenceDescription: "Restaurant",
      now: NOW,
    });
    assert.equal(r.droppedStale, true);
  });

  it("builds a histogram", () => {
    const h = scoreHistogram([92, 85, 72, 61, 55, 40]);
    assert.equal(h["90+"], 1);
    assert.equal(h["80-89"], 1);
    assert.equal(h["70-79"], 1);
    assert.equal(h["60-69"], 1);
    assert.equal(h["50-59"], 1);
    assert.equal(h["<50"], 1);
  });
});
