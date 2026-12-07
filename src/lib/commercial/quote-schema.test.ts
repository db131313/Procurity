import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emptyDraft,
  emptySign,
  quoteDraftSchema,
  validateStep,
} from "./quote-schema";

describe("commercial quote validators", () => {
  it("requires contact fields on step 1", () => {
    const r = validateStep(1, emptyDraft());
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.ok(r.errors.name || r.errors.email);
    }
  });

  it("requires a sign style and place on step 2", () => {
    const draft = emptyDraft();
    draft.signs = [{ ...emptySign(), style: undefined as never }];
    const r = validateStep(2, draft);
    assert.equal(r.ok, false);
  });

  it("accepts a complete payload", () => {
    const draft = {
      ...emptyDraft("blade"),
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "2125550100",
      address: "97 Diamond Street, Brooklyn NY",
      installFlexible: true,
      consent: true as const,
    };
    const parsed = quoteDraftSchema.safeParse(draft);
    assert.equal(parsed.success, true);
    const step4 = validateStep(4, draft);
    assert.equal(step4.ok, true);
  });

  it("allows honeypot fills at schema level (API fakes success)", () => {
    const draft = {
      ...emptyDraft(),
      name: "Bot",
      email: "bot@example.com",
      phone: "2125550100",
      address: "1 Main St",
      installFlexible: true,
      consent: true as const,
      website: "http://spam.example",
    };
    const parsed = quoteDraftSchema.safeParse(draft);
    assert.equal(parsed.success, true);
  });

  it("rejects copy with more than 3 lines", () => {
    const sign = {
      ...emptySign(),
      copy: "one\ntwo\nthree\nfour",
    };
    const draft = {
      ...emptyDraft(),
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "2125550100",
      address: "97 Diamond Street, Brooklyn NY",
      signs: [sign],
      installFlexible: true,
      consent: true as const,
    };
    const parsed = quoteDraftSchema.safeParse(draft);
    assert.equal(parsed.success, false);
  });

  it("accepts logo metadata on a sign", () => {
    const sign = {
      ...emptySign(),
      copy: "CAFE",
      fontStyle: "sans",
      logoFileName: "mark.svg",
      logoMime: "image/svg+xml",
      logoSize: 120,
      logoStorageId: "abc123",
    };
    const draft = {
      ...emptyDraft(),
      name: "Ada Lovelace",
      email: "ada@example.com",
      phone: "2125550100",
      address: "97 Diamond Street, Brooklyn NY",
      signs: [sign],
      installFlexible: true,
      consent: true as const,
    };
    const parsed = quoteDraftSchema.safeParse(draft);
    assert.equal(parsed.success, true);
  });
});

