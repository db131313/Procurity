import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PICKER_CITIES } from "@/lib/cities/picker";
import { MIN_CITY_ROWS, servedCityCodes } from "./ensure-fresh";

describe("servedCityCodes", () => {
  it("includes every served picker cityCode and the new markets", () => {
    const codes = servedCityCodes();
    assert.ok(codes.includes("nyc"));
    assert.ok(codes.includes("austin"));
    assert.ok(codes.includes("vancouver"));
    assert.ok(codes.includes("philadelphia"));
    assert.ok(codes.includes("new_orleans"));
    assert.ok(codes.includes("portland"));
    assert.ok(codes.includes("bergen"));
    assert.ok(codes.includes("middlesex_nj"));
    assert.ok(!codes.includes("westchester" as never));
    assert.equal(
      codes.length,
      PICKER_CITIES.filter((c) => c.served && c.cityCode).length,
    );
    assert.ok(MIN_CITY_ROWS >= 5);
  });
});
