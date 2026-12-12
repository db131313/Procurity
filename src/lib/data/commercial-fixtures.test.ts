/**
 * Per-city residential fixtures — must be dropped by classifyUse.
 * Commercial examples must keep. INCLUDE_MULTIFAMILY stays false.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyUse } from "./commercial-use";

type Case = {
  city: string;
  keep: boolean;
  occupancy?: string;
  buildingType?: string;
  permitType?: string;
  workType?: string;
  description?: string;
  useGroup?: string;
  jobType?: string;
};

const FIXTURES: Case[] = [
  // NYC DOB
  {
    city: "nyc",
    keep: false,
    buildingType: "1 Family",
    occupancy: "1 Family Dwelling",
    permitType: "Alteration",
  },
  {
    city: "nyc",
    keep: false,
    buildingType: "2 Family",
    description: "Kitchen remodel",
  },
  {
    city: "nyc",
    keep: true,
    buildingType: "Other",
    occupancy: "Commercial",
    description: "Retail storefront sign",
  },
  // NJ DCA
  {
    city: "hudson",
    keep: false,
    occupancy: "R-3",
    description: "Single family dwelling alteration",
  },
  {
    city: "hudson",
    keep: true,
    occupancy: "B",
    permitType: "Building",
    description: "Office tenant fit-out",
  },
  // Chicago
  {
    city: "chicago",
    keep: false,
    occupancy: "Residential",
    description: "Deck and fence for single-family home",
  },
  {
    city: "chicago",
    keep: true,
    occupancy: "Business",
    description: "Restaurant build-out",
  },
  // LA
  {
    city: "la",
    keep: false,
    buildingType: "Dwelling",
    workType: "Roofing",
    description: "Reroof single family residence",
  },
  {
    city: "la",
    keep: true,
    occupancy: "Commercial",
    description: "Wall sign for retail",
  },
  // SF
  {
    city: "sf",
    keep: false,
    useGroup: "R-3",
    occupancy: "R-3",
    description: "ADU kitchen/bath remodel",
  },
  {
    city: "sf",
    keep: true,
    useGroup: "R-2,B",
    occupancy: "R-2,B",
    description: "Mixed-use ground floor retail",
  },
  // Seattle
  {
    city: "seattle",
    keep: false,
    occupancy: "Residential",
    permitType: "Single Family / Duplex",
  },
  {
    city: "seattle",
    keep: true,
    occupancy: "Non-Residential",
    permitType: "Building",
  },
  // Boston
  {
    city: "boston",
    keep: false,
    description: "Condo unit renovation — bathroom remodel",
    occupancy: "Residential",
  },
  {
    city: "boston",
    keep: true,
    occupancy: "Commercial",
    description: "Hotel lobby renovation",
  },
  // Philly
  {
    city: "philly",
    keep: false,
    buildingType: "Townhouse",
    description: "Pool and patio",
  },
  {
    city: "philly",
    keep: true,
    occupancy: "Commercial",
    description: "Warehouse alteration",
  },
  // Austin
  {
    city: "austin",
    keep: false,
    occupancy: "Single Family",
    description: "Residential alteration",
  },
  {
    city: "austin",
    keep: true,
    occupancy: "Commercial",
    permitType: "Sign Permit",
  },
  // Fort Worth
  {
    city: "fort_worth",
    keep: false,
    description: "1-family dwelling fence",
  },
  {
    city: "fort_worth",
    keep: true,
    occupancy: "Commercial",
    description: "Shopping center facade",
  },
  // Miami-Dade
  {
    city: "miami_dade",
    keep: false,
    occupancy: "R",
  },
  {
    city: "miami_dade",
    keep: true,
    occupancy: "C",
  },
  // New Orleans
  {
    city: "new_orleans",
    keep: false,
    buildingType: "Two-family",
    description: "Roofing on residential",
  },
  {
    city: "new_orleans",
    keep: true,
    occupancy: "Commercial",
    description: "Bar renovation",
  },
  // Portland
  {
    city: "portland",
    keep: false,
    occupancy: "Residential",
    description: "Accessory dwelling unit",
  },
  {
    city: "portland",
    keep: true,
    occupancy: "Commercial",
    description: "Office alteration",
  },
  // Vancouver
  {
    city: "vancouver",
    keep: false,
    occupancy: "One Family Dwelling",
    description: "House renovation",
  },
  {
    city: "vancouver",
    keep: true,
    occupancy: "Commercial",
    description: "Retail tenant improvement",
  },
  // Beat: residential words beat generic commercial
  {
    city: "nyc",
    keep: false,
    permitType: "Alteration",
    description: "Residential alteration with commercial kitchen hood on 1-family",
  },
];

describe("commercial fixtures per city", () => {
  for (const c of FIXTURES) {
    it(`${c.city}: ${c.keep ? "keep" : "drop"} — ${c.description || c.occupancy || c.buildingType || c.useGroup}`, () => {
      const r = classifyUse(c);
      assert.equal(
        r.keep,
        c.keep,
        `${c.city} expected keep=${c.keep} got ${r.keep} (${r.reason}) for ${JSON.stringify(c)}`,
      );
    });
  }
});
