/**
 * Buy Score path for liquor / new-business *signals* (not building permits).
 * A fresh on-premises licence is a strong "opening soon" cue for sign shops.
 */

import { differenceInCalendarDays, parseISO } from "date-fns";
import type { ProjectPhase, ScoreConfidence } from "@/lib/db/types";
import {
  recencyScoreContinuous,
  type ScoringResult,
  type ScoringWeights,
} from "./engine";

function clamp(n: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, n));
}

/** Phase-fit table tuned for "business opening" signals. */
export const SIGNAL_PHASE_FIT: Record<ProjectPhase, number> = {
  pre_construction: 40,
  foundation_structure: 55,
  mep: 72,
  interior_finishing: 88,
  sign_ready: 96,
  signage_filed: 50,
};

export type LicenceTier = "on_prem_food_drink" | "off_prem" | "other";

export type SignalScoreInput = {
  issuedAt: string | null | undefined;
  licenceDescription?: string | null;
  /** True when NY parcel (or equivalent) confirmed commercial. */
  hasCommercialParcelMatch?: boolean;
  /** Optional now override for tests. */
  now?: Date;
};

export type SignalScoreResult = ScoringResult & {
  phase: ProjectPhase;
  licenceTier: LicenceTier;
  daysSinceIssue: number;
  droppedStale: false;
};

export type SignalScoreDrop = {
  droppedStale: true;
  daysSinceIssue: number | null;
  reason: string;
};

function parseDate(value?: string | null) {
  if (!value) return null;
  try {
    return parseISO(value.slice(0, 10));
  } catch {
    return null;
  }
}

/**
 * Licence age → buying-window phase. Older than 180 days → stale (drop).
 * issued <= 30d → sign_ready; 31–90 → interior_finishing; 91–180 → mep.
 */
export function signalPhaseFromLicenceAge(
  issuedAt: string | null | undefined,
  now: Date = new Date(),
): { phase: ProjectPhase; days: number } | null {
  const d = parseDate(issuedAt ?? null);
  if (!d) return null;
  const days = Math.max(0, differenceInCalendarDays(now, d));
  if (days > 180) return null;
  if (days <= 30) return { phase: "sign_ready", days };
  if (days <= 90) return { phase: "interior_finishing", days };
  return { phase: "mep", days };
}

/**
 * Occupancy/licence-class boost from SLA / CT description text.
 * on-premises restaurant/bar/tavern/hotel/club > off-premises liquor/wine > other.
 */
export function classifyLicenceTier(description?: string | null): LicenceTier {
  const d = String(description ?? "").toLowerCase();
  if (
    /restaurant|tavern|bar\b|night\s*club|club\b|hotel|motel|cabaret|brewpub|on[-\s]?premises|eating\s+place|catering/i.test(
      d,
    )
  ) {
    return "on_prem_food_drink";
  }
  if (
    /off[-\s]?premises|liquor\s+store|wine\s+store|package\s+store|grocery|drugstore|pharmacy|beer\s+only/i.test(
      d,
    )
  ) {
    return "off_prem";
  }
  return "other";
}

export function licenceOccupancyScore(tier: LicenceTier): number {
  if (tier === "on_prem_food_drink") return 92;
  if (tier === "off_prem") return 70;
  return 58;
}

const SIGNAL_WEIGHTS: ScoringWeights = {
  phaseFit: 0.42,
  recency: 0.28,
  projectSize: 0, // no cost — excluded
  occupancy: 0.22,
  filerSignal: 0, // excluded
  competitive: 0.08,
};

/**
 * Score a liquor / new-business signal. Returns drop when stale (>180d) or no date.
 */
export function scoreSignalProject(
  input: SignalScoreInput,
): SignalScoreResult | SignalScoreDrop {
  const now = input.now ?? new Date();
  const aged = signalPhaseFromLicenceAge(input.issuedAt, now);
  if (!aged) {
    const d = parseDate(input.issuedAt ?? null);
    const days = d
      ? Math.max(0, differenceInCalendarDays(now, d))
      : null;
    return {
      droppedStale: true,
      daysSinceIssue: days,
      reason: d ? "licence older than 180 days" : "missing licence issue date",
    };
  }

  const tier = classifyLicenceTier(input.licenceDescription);
  const phase = aged.phase;
  const days = aged.days;
  const phaseScore = SIGNAL_PHASE_FIT[phase];
  const recencyScore = recencyScoreContinuous(days);
  const occupancyScore = licenceOccupancyScore(tier);
  const competitiveScore = 91; // no competing sign permit on signals

  const factors = [
    { key: "phaseFit" as const, raw: phaseScore, w: SIGNAL_WEIGHTS.phaseFit },
    { key: "recency" as const, raw: recencyScore, w: SIGNAL_WEIGHTS.recency },
    {
      key: "occupancy" as const,
      raw: occupancyScore,
      w: SIGNAL_WEIGHTS.occupancy,
    },
    {
      key: "competitive" as const,
      raw: competitiveScore,
      w: SIGNAL_WEIGHTS.competitive,
    },
  ];
  const weightSum = factors.reduce((s, f) => s + f.w, 0) || 1;
  let raw = 0;
  const factorBreakdown: ScoringResult["factorBreakdown"] = factors.map((f) => {
    const weighted = f.raw * (f.w / weightSum);
    raw += weighted;
    return {
      key: f.key,
      available: true,
      rawScore: f.raw,
      weight: f.w,
      weighted,
      note: f.key,
    };
  });

  factorBreakdown.push(
    {
      key: "projectSize",
      available: false,
      rawScore: null,
      weight: 0,
      weighted: 0,
      note: "No estimated job cost — excluded",
    },
    {
      key: "filerSignal",
      available: false,
      rawScore: null,
      weight: 0,
      weighted: 0,
      note: "No GC/architect on licence signal — excluded",
    },
  );

  let score = Math.round(clamp(raw));

  // Cap: 90+ only for fresh (<=30d) on-premises restaurant/bar/etc.
  const canHit90 = days <= 30 && tier === "on_prem_food_drink";
  if (!canHit90 && score > 89) score = 89;

  let scoreConfidence: ScoreConfidence = "low";
  if (input.hasCommercialParcelMatch && days <= 60) {
    scoreConfidence = "medium";
  }

  const reasons = [
    `Signal phase from licence age (${days}d): ${phase.replace(/_/g, " ")}`,
    `Licence class: ${tier.replace(/_/g, " ")}`,
    `Recency: issued ${days}d ago → ${recencyScore.toFixed(1)}`,
    "New business signal — not a building permit",
    canHit90
      ? "Fresh on-premises food/drink licence — uncapped"
      : "Score capped at 89 unless ≤30d on-premises restaurant/bar",
  ];

  const window =
    phase === "sign_ready"
      ? "1–3 weeks"
      : phase === "interior_finishing"
        ? "2–4 weeks"
        : "4–8 weeks";

  return {
    droppedStale: false,
    phase,
    licenceTier: tier,
    daysSinceIssue: days,
    score,
    estValueLow: 8000,
    estValueHigh: 28000,
    buyingWindowEstimate: window,
    scoreReasons: reasons,
    phaseConfidence: days <= 30 ? 0.75 : 0.6,
    scoreConfidence,
    factorsAvailable: 4,
    factorsTotal: 6,
    factorBreakdown,
  };
}

/** Bucket scores for sync logs / PR histograms. */
export function scoreHistogram(
  scores: number[],
): Record<string, number> {
  const buckets: Record<string, number> = {
    "90+": 0,
    "80-89": 0,
    "70-79": 0,
    "60-69": 0,
    "50-59": 0,
    "<50": 0,
  };
  for (const s of scores) {
    if (s >= 90) buckets["90+"]! += 1;
    else if (s >= 80) buckets["80-89"]! += 1;
    else if (s >= 70) buckets["70-79"]! += 1;
    else if (s >= 60) buckets["60-69"]! += 1;
    else if (s >= 50) buckets["50-59"]! += 1;
    else buckets["<50"]! += 1;
  }
  return buckets;
}
