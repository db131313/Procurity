import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeBestLocations,
  computeNeighborhoods,
  computePipeline,
  computeStages,
} from "./home-stats";
import type { PipelineItem, Project } from "@/lib/db/types";

function proj(partial: Partial<Project> & Pick<Project, "id" | "score">): Project {
  return {
    city: "nyc",
    bin: null,
    jobNumber: partial.id,
    address: partial.address ?? "100 Main St",
    borough: partial.borough ?? "Brooklyn",
    zip: partial.zip ?? "11201",
    latitude: 40.7,
    longitude: -73.9,
    jobType: null,
    buildingType: null,
    occupancy: "commercial",
    description: null,
    estimatedJobCost: null,
    phase: partial.phase ?? "sign_ready",
    phaseConfidence: 0.5,
    scoreConfidence: "medium",
    scoreReasons: [],
    tradeScores: {
      signage: 80,
      lighting: 50,
      glass: 40,
      security: 30,
      flooring: 20,
    },
    estValueLow: partial.estValueLow ?? 5000,
    estValueHigh: partial.estValueHigh ?? 12000,
    buyingWindowEstimate: "Soon",
    gcName: null,
    architectName: null,
    architectFirm: null,
    architectPhone: null,
    architectEmail: null,
    architectWebsite: null,
    architectLicense: null,
    engineerName: null,
    engineerFirm: null,
    engineerPhone: null,
    engineerEmail: null,
    engineerWebsite: null,
    engineerLicense: null,
    ownerName: null,
    filerName: null,
    filerFirm: null,
    hasSignPermit: false,
    lastActivityAt: new Date().toISOString(),
    filingDate: null,
    sourceDataset: "test",
    updatedAt: new Date().toISOString(),
    ...partial,
  };
}

describe("dashboard home-stats", () => {
  it("ranks top 3 neighborhoods by 80+ count", () => {
    const projects = [
      proj({ id: "1", score: 90, borough: "Brooklyn" }),
      proj({ id: "2", score: 85, borough: "Brooklyn" }),
      proj({ id: "3", score: 88, borough: "Queens" }),
      proj({ id: "4", score: 50, borough: "Manhattan" }),
      proj({ id: "5", score: 81, borough: "Bronx" }),
    ];
    const n = computeNeighborhoods(projects);
    assert.equal(n[0]?.name, "Brooklyn");
    assert.equal(n[0]?.count, 2);
    assert.equal(n.length, 3);
  });

  it("buckets stages and never fabricates best rows", () => {
    const projects = [
      proj({ id: "a", score: 90, phase: "sign_ready" }),
      proj({ id: "b", score: 82, phase: "pre_construction" }),
      proj({ id: "c", score: 40, phase: "mep" }),
    ];
    const stages = computeStages(projects);
    assert.equal(stages.find((s) => s.key === "sign_ready")?.count, 1);
    assert.equal(stages.find((s) => s.key === "structure")?.count, 1);
    assert.equal(stages.find((s) => s.key === "mep")?.count, 0);
    const best = computeBestLocations(projects);
    assert.equal(best.length, 3);
    assert.equal(best[0]?.id, "a");
  });

  it("counts pipeline stages without inventing totals", () => {
    const items = [
      { stage: "new" },
      { stage: "new" },
      { stage: "contacted" },
      { stage: "won" },
    ] as PipelineItem[];
    const p = computePipeline(items);
    assert.deepEqual(p, { new: 2, contacted: 1, quoted: 0 });
  });
});
