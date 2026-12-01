import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { emptyDraft } from "@/lib/commercial/quote-schema";

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    ...emptyDraft("blade"),
    name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "2125550100",
    address: "97 Diamond Street, Brooklyn NY",
    installFlexible: true,
    consent: true,
    website: "",
    ...overrides,
  };
}

function formFrom(payload: unknown, files: File[] = []) {
  const form = new FormData();
  form.set("payload", JSON.stringify(payload));
  for (const f of files) form.append("files", f);
  return form;
}

describe("POST /api/commercial/quote", () => {
  afterEach(() => {
    delete process.env.QUOTE_EMAIL_FORCE_FAIL;
  });

  it("accepts a valid request and returns a reference", async () => {
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/commercial/quote", {
      method: "POST",
      headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200)}` },
      body: formFrom(validPayload()),
    });
    const res = await POST(req);
    const json = (await res.json()) as {
      ok: boolean;
      reference: string;
    };
    assert.equal(res.status, 200);
    assert.equal(json.ok, true);
    assert.match(json.reference, /^PQ-\d{4}$/);
  });

  it("rejects missing contact fields", async () => {
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/commercial/quote", {
      method: "POST",
      headers: { "x-forwarded-for": `10.1.0.${Math.floor(Math.random() * 200)}` },
      body: formFrom(
        validPayload({ name: "", email: "not-an-email", phone: "" }),
      ),
    });
    const res = await POST(req);
    const json = (await res.json()) as {
      ok: boolean;
      error: string;
      errors?: Record<string, string>;
    };
    assert.equal(res.status, 400);
    assert.equal(json.ok, false);
    assert.equal(json.error, "validation");
    assert.ok(json.errors);
  });

  it("returns fake success for honeypot fills", async () => {
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/commercial/quote", {
      method: "POST",
      headers: { "x-forwarded-for": `10.2.0.${Math.floor(Math.random() * 200)}` },
      body: formFrom(validPayload({ website: "http://spam.example" })),
    });
    const res = await POST(req);
    const json = (await res.json()) as { ok: boolean; reference: string };
    assert.equal(res.status, 200);
    assert.equal(json.ok, true);
    assert.equal(json.reference, "PQ-0000");
  });

  it("rate limits after 5 requests from the same IP", async () => {
    const { POST } = await import("./route");
    const ip = `10.3.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`;
    let lastStatus = 200;
    for (let i = 0; i < 6; i++) {
      const req = new Request("http://localhost/api/commercial/quote", {
        method: "POST",
        headers: { "x-forwarded-for": ip },
        body: formFrom(validPayload({ email: `u${i}@example.com` })),
      });
      const res = await POST(req);
      lastStatus = res.status;
      if (i < 5) assert.equal(res.status, 200);
    }
    assert.equal(lastStatus, 429);
  });

  it("still saves when email sending throws", async () => {
    process.env.QUOTE_EMAIL_FORCE_FAIL = "1";
    const { POST } = await import("./route");
    const { getQuoteRequest } = await import("@/lib/commercial/quote-store");
    const req = new Request("http://localhost/api/commercial/quote", {
      method: "POST",
      headers: {
        "x-forwarded-for": `10.4.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`,
      },
      body: formFrom(validPayload({ email: "email-fail@example.com" })),
    });
    const res = await POST(req);
    const json = (await res.json()) as {
      ok: boolean;
      reference: string;
      id?: string;
    };
    assert.equal(res.status, 200);
    assert.equal(json.ok, true);
    assert.match(json.reference, /^PQ-\d{4}$/);
    const saved = await getQuoteRequest(json.reference);
    assert.ok(saved);
    assert.equal(saved!.email, "email-fail@example.com");
  });
});

