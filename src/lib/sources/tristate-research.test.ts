import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allTristateWaitlisted,
  liveTristateFindings,
  TRISTATE_FEED_FINDINGS,
} from "./tristate-research";
import { PICKER_CITIES, NY_METRO_REGION } from "@/lib/cities/picker";
import {
  normalizeBlockLot,
  parcelCacheKey,
} from "./nj-parcels";
import { isNjDcaCommercialRow, mapNjDcaJoined } from "./nj-dca";

describe("tri-state feed honesty", () => {
  it("does not mark any researched area live without addresses + coordinates", () => {
    for (const f of TRISTATE_FEED_FINDINGS) {
      if (f.decision === "live") {
        assert.equal(f.hasAddresses, true);
        assert.equal(f.hasCoordinates, true);
      }
    }
    assert.equal(allTristateWaitlisted(), false);
    assert.ok(liveTristateFindings().length >= 1);
  });

  it("groups NY metro picker entries under one region label", () => {
    const metro = PICKER_CITIES.filter((c) => c.region === NY_METRO_REGION);
    assert.ok(metro.some((c) => c.id === "nyc" && c.served));
    assert.ok(metro.some((c) => c.id === "bergen" && c.served));
    assert.ok(metro.some((c) => c.id === "middlesex_nj" && c.served));
    // Signal areas start Coming soon until ≥25 live rows exist
    assert.ok(metro.some((c) => c.id === "westchester" && !c.served));
    assert.ok(metro.some((c) => c.id === "nassau" && !c.served));
    assert.ok(metro.some((c) => c.id === "suffolk" && !c.served));
    assert.ok(metro.some((c) => c.id === "fairfield_ct" && !c.served));
    assert.ok(
      metro
        .filter((c) =>
          ["nassau", "suffolk", "westchester", "fairfield_ct"].includes(c.id),
        )
        .every((c) => Boolean(c.comingSoonReason)),
    );
    assert.ok(metro.every((c) => c.regionLabel === "NY / NJ / CT metro"));
  });

  it("documents signal feeds with addresses", () => {
    const signals = TRISTATE_FEED_FINDINGS.filter((f) => f.decision === "signals");
    assert.ok(signals.length >= 2);
    for (const f of signals) {
      assert.equal(f.hasAddresses, true);
      assert.ok(f.feedUrl);
    }
  });
});

describe("nj parcel normalize", () => {
  it("strips leading zeros and keeps qualifiers", () => {
    assert.equal(normalizeBlockLot("001"), "1");
    assert.equal(normalizeBlockLot("001.01"), "1.01");
    assert.equal(normalizeBlockLot("5.02"), "5.02");
    assert.equal(normalizeBlockLot("1,5"), "1");
    assert.equal(normalizeBlockLot("6  01"), "6.01");
    assert.equal(normalizeBlockLot("6 01"), "6.01");
    assert.equal(parcelCacheKey("0222", "143", "27"), "0222_143_27");
  });
});

describe("nj dca mapper", () => {
  it("maps a joined commercial row and skips residential use groups", () => {
    assert.equal(
      isNjDcaCommercialRow({
        usegroup: "R-5",
        usegroupdesc: "International Residential Code",
      }),
      false,
    );
    assert.equal(
      isNjDcaCommercialRow({
        usegroup: "B",
        usegroupdesc: "Business Uses",
      }),
      true,
    );
    const permit = mapNjDcaJoined(
      {
        row: {
          pk: "022210006474",
          permitno: "26-849",
          muniname: "GLEN ROCK",
          county: "BERGEN",
          permittypedesc: "Addition",
          usegroup: "B",
          usegroupdesc: "Business Uses",
          constcost: "326200",
          permitdate: "2026-10-05T00:00:00.000",
          permitstatusdesc: "Permit",
        },
        address: "81 DELMAR AVE",
        lat: 40.957,
        lng: -74.1135,
      },
      "bergen",
    );
    assert.ok(permit);
    assert.equal(permit!.address, "81 DELMAR AVE");
    assert.equal(permit!.latitude, 40.957);
    assert.equal(permit!.sourceDataset, "nj-dca-w9se-dmra");
  });
});
