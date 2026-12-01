import type { PipelineItem, Project, ProjectPhase } from "@/lib/db/types";
import { PHASE_LABELS } from "@/lib/db/types";
import { formatMoneyRange } from "@/lib/format";
import { projectTeaserLabel } from "@/lib/cities/teaser-label";

export type NeighborhoodStat = { name: string; count: number };
export type StageStat = {
  key: "sign_ready" | "finishing" | "mep" | "structure";
  label: string;
  count: number;
};
export type PipelineStat = { new: number; contacted: number; quoted: number };
export type BestLocation = {
  id: string;
  address: string;
  lat: number;
  lng: number;
  type: string | null;
  stage: string;
  estValue: string | null;
};

const HOT = 80;

function shortPhase(phase: ProjectPhase): string {
  switch (phase) {
    case "sign_ready":
    case "signage_filed":
      return "Sign ready";
    case "interior_finishing":
      return "Finishing";
    case "mep":
      return "MEP";
    case "foundation_structure":
      return "Structure";
    case "pre_construction":
      return "Pre-construction";
    default:
      return PHASE_LABELS[phase] ?? phase;
  }
}

function areaName(p: Project): string {
  const borough = p.borough?.trim();
  if (borough) return borough;
  const zip = p.zip?.trim();
  if (zip) return zip;
  return p.city.replace(/_/g, " ");
}

/** Top 3 neighborhoods by count of 80+ projects. */
export function computeNeighborhoods(projects: Project[]): NeighborhoodStat[] {
  const hot = projects.filter((p) => p.score >= HOT);
  const counts = new Map<string, number>();
  for (const p of hot) {
    const name = areaName(p);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 3);
}

/** Stage buckets for 80+ projects (fixed order). */
export function computeStages(projects: Project[]): StageStat[] {
  const hot = projects.filter((p) => p.score >= HOT);
  const buckets: StageStat[] = [
    { key: "sign_ready", label: "Sign ready", count: 0 },
    { key: "finishing", label: "Finishing", count: 0 },
    { key: "mep", label: "MEP", count: 0 },
    { key: "structure", label: "Structure", count: 0 },
  ];
  for (const p of hot) {
    if (p.phase === "sign_ready" || p.phase === "signage_filed") {
      buckets[0]!.count += 1;
    } else if (p.phase === "interior_finishing") {
      buckets[1]!.count += 1;
    } else if (p.phase === "mep") {
      buckets[2]!.count += 1;
    } else if (
      p.phase === "foundation_structure" ||
      p.phase === "pre_construction"
    ) {
      buckets[3]!.count += 1;
    }
  }
  return buckets;
}

export function computePipeline(items: PipelineItem[]): PipelineStat {
  return {
    new: items.filter((i) => i.stage === "new").length,
    contacted: items.filter((i) => i.stage === "contacted").length,
    quoted: items.filter((i) => i.stage === "quoted").length,
  };
}

export function computeBestLocations(projects: Project[]): BestLocation[] {
  return [...projects]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((p) => {
      const est =
        p.estValueLow > 0 || p.estValueHigh > 0
          ? formatMoneyRange(p.estValueLow, p.estValueHigh)
          : null;
      const type = projectTeaserLabel(p.jobType, p.occupancy, p.buildingType);
      return {
        id: p.id,
        address: p.address,
        lat: p.latitude,
        lng: p.longitude,
        type,
        stage: shortPhase(p.phase),
        estValue: est,
      };
    });
}

export function countAreas(projects: Project[], zipCodes?: string[]): number {
  if (Array.isArray(zipCodes) && zipCodes.length > 0) {
    return new Set(zipCodes).size;
  }
  const cities = new Set(projects.map((p) => p.city));
  if (cities.size > 0) return cities.size;
  const boroughs = new Set(
    projects.map((p) => p.borough).filter(Boolean) as string[],
  );
  return boroughs.size || 0;
}
