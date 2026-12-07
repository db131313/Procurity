import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isNassauCommercialLicense,
  mapCtLiquorRowToRaw,
  mapNySlaRowToRaw,
} from "./business-signals";
import { isCommercialPropClass } from "./ny-parcels";
import {
  normalizeAddressKey,
  setCachedGeocode,
  getCachedGeocode,
} from "@/lib/geo/census-geocode";
import { classifyUse } from "@/lib/data/commercial-use";

describe("ny parcel prop class", () => {
  it("keeps 4xx–8xx and drops 2xx residential", () => {
    assert.equal(isCommercialPropClass("421"), true);
    assert.equal(isCommercialPropClass("710"), true);
    assert.equal(isCommercialPropClass("210"), false);
    assert.equal(isCommercialPropClass("311"), false);
    assert.equal(isCommercialPropClass(""), false);
  });
});

describe("census geocode cache", () => {
  it("normalizes keys and round-trips cache entries", async () => {
    const input = {
      street: "20 E Park Ave",
      city: "Long Beach",
      state: "NY",
      zip: "11561",
    };
    assert.match(normalizeAddressKey(input), /PARK/);
    await setCachedGeocode(input, {
      lat: 40.5884,
      lng: -73.66326,
      matchedAddress: "20 E PARK AVE, LONG BEACH, NY, 11561",
    });
    const hit = await getCachedGeocode(input);
    assert.ok(hit);
    assert.equal(hit!.lat, 40.5884);
  });
});

describe("signal → raw project mapping", () => {
  it("maps NY SLA fixture and passes commercial gate", () => {
    const raw = mapNySlaRowToRaw(
      {
        licensepermitid: "0340-22-112129",
        premisescounty: "Nassau",
        description: "Restaurant",
        legalname: "123FED LLC",
        dba: "SHORE HOUSE",
        actualaddressofpremises: "20 22 E PARK AVE",
        city: "LONG BEACH",
        zipcode: "11561",
        originalissuedate: "2026-12-05T00:00:00.000",
      },
      "nassau",
      { lat: 40.5884, lng: -73.66326 },
    );
    assert.ok(raw);
    assert.equal(raw!.sourceDataset, "ny-sla-licenses");
    assert.equal(raw!.permitType, "New business signal");
    assert.match(raw!.description || "", /Not a building permit/i);
    assert.equal(
      classifyUse({
        occupancy: raw!.occupancy,
        buildingType: raw!.buildingType,
        description: raw!.description,
        permitType: raw!.permitType,
      }).keep,
      true,
    );
  });

  it("Nassau licence-class gate keeps restaurants and drops farm/home", () => {
    assert.equal(isNassauCommercialLicense("Restaurant"), true);
    assert.equal(isNassauCommercialLicense("Liquor Store"), true);
    assert.equal(isNassauCommercialLicense("Grocery Store"), true);
    assert.equal(isNassauCommercialLicense("Farm winery home"), false);
  });

  it("maps CT liquor fixture", () => {
    const raw = mapCtLiquorRowToRaw(
      {
        credential: "LIQ.0001",
        dba: "Test Bistro",
        backer: "Test LLC",
        permit_address: "200 Atlantic St",
        permit_city: "Stamford",
        permit_zip: "06901",
        effective_date: "01/15/2026",
        status: "ACTIVE",
      },
      { lat: 41.05, lng: -73.54 },
    );
    assert.ok(raw);
    assert.equal(raw!.sourceDataset, "ct-liquor-permits");
    assert.match(raw!.description || "", /Not a building permit/i);
  });
});
