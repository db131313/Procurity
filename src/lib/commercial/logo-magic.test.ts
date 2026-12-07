import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  logoExtMatchesBytes,
  sniffLogoKind,
} from "./logo-magic";
import { sanitizeSvg } from "./sanitize-svg";

describe("logo magic bytes", () => {
  it("accepts PNG with .png", () => {
    const bytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const r = logoExtMatchesBytes("logo.png", bytes);
    assert.equal(r.ok, true);
  });

  it("rejects renamed exe", () => {
    const bytes = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const r = logoExtMatchesBytes("logo.png", bytes);
    assert.equal(r.ok, false);
  });

  it("detects SVG text", () => {
    const bytes = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>',
      "utf8",
    );
    assert.equal(sniffLogoKind(bytes), "svg");
    const r = logoExtMatchesBytes("mark.svg", bytes);
    assert.equal(r.ok, true);
  });
});

describe("sanitizeSvg", () => {
  it("rejects script tags", () => {
    const r = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    assert.equal(r.ok, false);
  });

  it("strips event handlers and keeps shape", () => {
    const r = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><rect onclick="evil()" width="10" height="10"/></svg>',
    );
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(/onclick/i.test(r.svg), false);
      assert.equal(/<rect/i.test(r.svg), true);
    }
  });

  it("rejects remote href", () => {
    const r = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.example/x.png"/></svg>',
    );
    assert.equal(r.ok, false);
  });
});
