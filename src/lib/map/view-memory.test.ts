import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decodeMapViewCookie,
  encodeMapViewCookie,
  isSavedMapView,
} from "./view-memory";

describe("map view memory", () => {
  it("round-trips cookie payload under 1KB", () => {
    const view = {
      areas: ["nyc", "nassau", "westchester", "bergen"],
      center: [-73.51234, 40.78901] as [number, number],
      zoom: 10.456,
    };
    const encoded = encodeMapViewCookie(view);
    assert.ok(encoded.length < 1024);
    const decoded = decodeMapViewCookie(encoded);
    assert.ok(decoded);
    assert.deepEqual(decoded!.areas, view.areas);
    assert.equal(decoded!.center[0], -73.5123);
    assert.equal(decoded!.center[1], 40.789);
    assert.equal(decoded!.zoom, 10.46);
  });

  it("validates SavedMapView shape", () => {
    assert.equal(isSavedMapView(null), false);
    assert.equal(isSavedMapView({ areas: [], center: [1, 2], zoom: 3 }), true);
    assert.equal(isSavedMapView({ areas: ["nyc"], center: [1], zoom: 3 }), false);
  });
});
