import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { PICKER_CITIES } from "@/lib/cities/picker";
import type { UserRecord } from "@/lib/db/types";
import {
  loadPickerCitiesSafe,
  pickerOrStatic,
  resolveMapAuthOutcome,
} from "./map-page-safe";

function fakeUser(partial: Partial<UserRecord> = {}): UserRecord {
  return {
    id: "u1",
    firebaseUid: "fb1",
    email: "user@example.com",
    name: "User",
    plan: "pro",
    devPlanOverride: null,
    zipCodes: ["10001"],
    trialEndsAt: null,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    promotionCode: null,
    zipAllowance: 9999,
    notificationPrefs: {
      email: true,
      hotOpportunities: true,
      phaseChanges: true,
    },
    onboardingComplete: true,
    createdAt: new Date().toISOString(),
    ...partial,
  };
}

describe("map page fail-soft", () => {
  it("redirects to login when DB layer leaves user null (unreachable Neon)", () => {
    const outcome = resolveMapAuthOutcome(null, () => false);
    assert.equal(outcome.kind, "redirect");
    if (outcome.kind === "redirect") {
      assert.equal(outcome.to, "/login?next=/app/map");
    }
  });

  it("redirects to onboarding when zip pick is required", () => {
    const outcome = resolveMapAuthOutcome(fakeUser({ plan: "trial", zipCodes: [] }), (u) =>
      u.zipCodes.length === 0,
    );
    assert.equal(outcome.kind, "redirect");
    if (outcome.kind === "redirect") {
      assert.equal(outcome.to, "/app/onboarding");
    }
  });

  it("falls back to static picker when resolvePickerCities throws", async () => {
    const load = mock.fn(async () => {
      throw new Error("Can't reach database server");
    });
    const cities = await loadPickerCitiesSafe(load);
    assert.equal(load.mock.callCount(), 1);
    assert.equal(cities, PICKER_CITIES);
    assert.ok(cities.some((c) => c.id === "nyc" && c.served));
  });

  it("pickerOrStatic keeps a successful resolve", () => {
    const subset = PICKER_CITIES.slice(0, 2);
    assert.equal(pickerOrStatic(subset), subset);
  });
});
