import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isReloadNavigation } from "./is-reload";

describe("isReloadNavigation", () => {
  it("returns false in node without a navigation entry", () => {
    assert.equal(isReloadNavigation(), false);
  });
});
