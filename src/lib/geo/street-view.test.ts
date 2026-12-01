import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bearingDegrees,
  clampHeading,
  GOOGLE_PANO_MAX_DISTANCE_M,
  haversineM,
  isGooglePanoAcceptable,
} from "./street-view";

describe("bearingDegrees", () => {
  it("points north when target is due north", () => {
    const h = bearingDegrees(
      { lat: 40.73, lng: -73.99 },
      { lat: 40.74, lng: -73.99 },
    );
    assert.ok(h < 1 || h > 359);
  });

  it("points east when target is due east", () => {
    const h = bearingDegrees(
      { lat: 40.73, lng: -73.99 },
      { lat: 40.73, lng: -73.98 },
    );
    assert.ok(Math.abs(h - 90) < 1);
  });

  it("clampHeading normalizes negatives and >360", () => {
    assert.equal(clampHeading(-10), 350);
    assert.equal(clampHeading(370), 10);
  });
});

describe("40 m Google pano rule", () => {
  const project = { lat: 40.758, lng: -73.9855 };

  it("accepts a pano about 20 m away", () => {
    // ~20 m north
    const pano = { lat: project.lat + 0.00018, lng: project.lng };
    const dist = haversineM(project.lat, project.lng, pano.lat, pano.lng);
    assert.ok(dist > 15 && dist < 30);
    const check = isGooglePanoAcceptable(project, pano);
    assert.equal(check.ok, true);
    assert.ok(check.distanceM != null && check.distanceM <= GOOGLE_PANO_MAX_DISTANCE_M);
  });

  it("rejects a pano about 90 m away", () => {
    // ~90 m north
    const pano = { lat: project.lat + 0.00081, lng: project.lng };
    const dist = haversineM(project.lat, project.lng, pano.lat, pano.lng);
    assert.ok(dist > 80 && dist < 100);
    const check = isGooglePanoAcceptable(project, pano);
    assert.equal(check.ok, false);
    assert.ok(check.distanceM != null && check.distanceM > GOOGLE_PANO_MAX_DISTANCE_M);
  });

  it("rejects missing pano coordinates", () => {
    const check = isGooglePanoAcceptable(project, { lat: null, lng: null });
    assert.equal(check.ok, false);
    assert.equal(check.distanceM, null);
  });
});
