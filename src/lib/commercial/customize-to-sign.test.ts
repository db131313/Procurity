import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { customizeStateToSign } from "./customize-to-sign";
import { defaultCustomizeState } from "./sign-options";
import { SIGN_TYPE_CARDS } from "./sign-types";
import { signSchema } from "./quote-schema";

describe("customizeStateToSign", () => {
  for (const meta of SIGN_TYPE_CARDS) {
    it(`builds a valid ${meta.slug} sign`, () => {
      const state = defaultCustomizeState(meta.slug);
      state.copy = "ACME";
      state.height = "24 in";
      state.quantity = 2;
      const sign = customizeStateToSign(meta, state);
      const parsed = signSchema.safeParse(sign);
      assert.equal(parsed.success, true, JSON.stringify(parsed.error?.issues));
      assert.equal(sign.style, meta.slug);
      assert.match(sign.notes, /Customized from/);
      assert.equal(sign.customizedFrom, meta.title);
      assert.equal(sign.quantity, 2);
    });
  }
});
