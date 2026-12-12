import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  APP_NAV_COLLAPSED_W_PX,
  APP_NAV_CONTENT_PAD_PX,
  APP_NAV_EXPANDED_W_PX,
  APP_NAV_INSET_PX,
  APP_NAV_MAP_LEFT_OFFSET_PX,
  APP_NAV_EXPANDED_KEY,
} from "./side-nav";

describe("IQ side nav layout constants", () => {
  it("keeps the 32px float inset and 72/232 widths from the spec", () => {
    assert.equal(APP_NAV_INSET_PX, 32);
    assert.equal(APP_NAV_COLLAPSED_W_PX, 72);
    assert.equal(APP_NAV_EXPANDED_W_PX, 232);
    assert.equal(APP_NAV_EXPANDED_KEY, "pc_app_nav_expanded");
  });

  it("offsets map chrome by inset + collapsed width + 16", () => {
    assert.equal(APP_NAV_MAP_LEFT_OFFSET_PX, 32 + 72 + 16);
  });

  it("reserves content pad of inset + collapsed + 24", () => {
    assert.equal(APP_NAV_CONTENT_PAD_PX, 32 + 72 + 24);
  });
});
