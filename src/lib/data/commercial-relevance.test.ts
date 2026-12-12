import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyRelevance } from "./commercial-relevance";

describe("classifyRelevance", () => {
  it("keeps tenant fit-out / new building / sign / CO", () => {
    assert.equal(
      classifyRelevance({ description: "Tenant fit-out for retail" }).keep,
      true,
    );
    assert.equal(
      classifyRelevance({ description: "New building construction" }).keep,
      true,
    );
    assert.equal(
      classifyRelevance({ description: "Storefront signage" }).keep,
      true,
    );
    assert.equal(
      classifyRelevance({ description: "Certificate of occupancy" }).keep,
      true,
    );
  });

  it("drops trade/maintenance-only scopes", () => {
    assert.equal(
      classifyRelevance({ description: "Electrical maintenance" }).keep,
      false,
    );
    assert.equal(
      classifyRelevance({ description: "Re-roof commercial building" }).keep,
      false,
    );
    assert.equal(
      classifyRelevance({ description: "HVAC change-out" }).keep,
      false,
    );
    assert.equal(
      classifyRelevance({ description: "Elevator modernization" }).keep,
      false,
    );
    assert.equal(
      classifyRelevance({ description: "Fire alarm modification" }).keep,
      false,
    );
  });

  it("keeps new business signals", () => {
    assert.equal(
      classifyRelevance({
        jobType: "New business signal",
        description: "Restaurant",
        isSignal: true,
      }).keep,
      true,
    );
  });
});
