import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allTristateWaitlisted,
  TRISTATE_FEED_FINDINGS,
} from "./tristate-research";
import { PICKER_CITIES, NY_METRO_REGION } from "@/lib/cities/picker";

describe("tri-state feed honesty", () => {
  it("does not mark any researched area live without addresses", () => {
    for (const f of TRISTATE_FEED_FINDINGS) {
      if (f.decision === "live") {
        assert.equal(f.hasAddresses, true);
        assert.equal(f.hasCoordinates, true);
      }
    }
    assert.equal(allTristateWaitlisted(), true);
  });

  it("groups NY metro picker entries under one region label", () => {
    const metro = PICKER_CITIES.filter((c) => c.region === NY_METRO_REGION);
    assert.ok(metro.some((c) => c.id === "nyc" && c.served));
    assert.ok(metro.some((c) => c.id === "bergen" && !c.served));
    assert.ok(metro.some((c) => c.id === "westchester" && !c.served));
    assert.ok(metro.every((c) => c.regionLabel === "NY / NJ / CT metro"));
  });
});
