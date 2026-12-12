/**
 * Work-scope relevance for sign companies.
 * Commercial land use is not enough — trade/maintenance-only permits drop.
 * Unknown scope = dropped (never invent evidence).
 */

export type WorkClass =
  | "new_building"
  | "addition"
  | "fit_out"
  | "alteration"
  | "change_of_use"
  | "certificate"
  | "sign_facade"
  | "restaurant_retail"
  | "trade_only"
  | "unknown";

export type ClassifyRelevanceInput = {
  occupancy?: string | null;
  buildingType?: string | null;
  permitType?: string | null;
  workType?: string | null;
  description?: string | null;
  jobType?: string | null;
  /** New business signals are always relevant. */
  isSignal?: boolean;
};

export type ClassifyRelevanceResult = {
  workClass: WorkClass;
  keep: boolean;
  reason: string;
};

function haystack(input: ClassifyRelevanceInput): string {
  return [
    input.occupancy,
    input.buildingType,
    input.permitType,
    input.workType,
    input.description,
    input.jobType,
  ]
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Explicit KEEP scopes (sign / TI / new construction / CO). */
const KEEP_RE =
  /\b(?:new\s+(?:building|construction|structure)|addition|tenant\s+fit[-\s]?out|tenant\s+improvement|interior\s+build[-\s]?out|fit[-\s]?out|build[-\s]?out|change\s+of\s+(?:use|occupancy)|(?:temporary\s+)?certificate\s+of\s+occupancy|\btco\b|sign(?:age)?|facade|façade|storefront|awning|canopy|restaurant|retail|hotel|office\s+alter|alteration\s+with|alter\/repair|renovation|remodel)\b/i;

/** DROP: trade / maintenance-only scopes. */
const DROP_RE =
  /\b(?:re[-\s]?roof|reroof|roof(?:ing)?\s+(?:repair|replace|replacement)|hvac|a\/?c\s+change|air\s+condition|plumbing|electrical|mechanic(?:al)?\s+(?:repair|maintenance|work)|fire\s+alarm|sprinkler|elevator|fence|solar|ev\s+charg|tuckpoint|masonry\s+repair|demolition[-\s]?only|\bdemo\b|utility\s+connection|generator|antenna|low[-\s]?voltage|marine\s+fender|charging\s+station|window(?:s)?\s+(?:replace|replacement)|impact\s+window|plywood\s+fence|stack\/?silo|silo\s+dismantl)\b/i;

export function classifyRelevance(
  input: ClassifyRelevanceInput,
): ClassifyRelevanceResult {
  if (input.isSignal || /new business signal/i.test(String(input.jobType || ""))) {
    return {
      workClass: "restaurant_retail",
      keep: true,
      reason: "new business signal",
    };
  }

  const hay = haystack(input);
  if (!hay) {
    return { workClass: "unknown", keep: false, reason: "no work scope data" };
  }

  // Trade/maintenance loses even if "commercial" appears elsewhere.
  if (DROP_RE.test(hay) && !KEEP_RE.test(hay.replace(DROP_RE, " "))) {
    return { workClass: "trade_only", keep: false, reason: "trade/maintenance only" };
  }
  if (DROP_RE.test(hay) && !/\b(?:tenant|fit[-\s]?out|new\s+building|storefront|sign|facade|change\s+of\s+use|certificate\s+of\s+occupancy)\b/i.test(hay)) {
    return { workClass: "trade_only", keep: false, reason: "trade/maintenance only" };
  }

  if (/\bnew\s+(?:building|construction)\b/i.test(hay)) {
    return { workClass: "new_building", keep: true, reason: "new building" };
  }
  if (/\baddition\b/i.test(hay)) {
    return { workClass: "addition", keep: true, reason: "addition" };
  }
  if (/\b(?:tenant\s+fit[-\s]?out|tenant\s+improvement|interior\s+build[-\s]?out|fit[-\s]?out|build[-\s]?out)\b/i.test(hay)) {
    return { workClass: "fit_out", keep: true, reason: "tenant fit-out" };
  }
  if (/\bchange\s+of\s+(?:use|occupancy)\b/i.test(hay)) {
    return { workClass: "change_of_use", keep: true, reason: "change of use" };
  }
  if (/\b(?:certificate\s+of\s+occupancy|\btco\b)\b/i.test(hay)) {
    return { workClass: "certificate", keep: true, reason: "certificate of occupancy" };
  }
  if (/\b(?:sign(?:age)?|facade|façade|storefront|awning|canopy)\b/i.test(hay)) {
    return { workClass: "sign_facade", keep: true, reason: "sign/facade/storefront" };
  }
  if (/\b(?:restaurant|retail|hotel|office)\b/i.test(hay) && /\b(?:alter|renovat|remodel|improv|interior)\b/i.test(hay)) {
    return {
      workClass: "restaurant_retail",
      keep: true,
      reason: "restaurant/retail/hotel/office alteration",
    };
  }
  if (/\b(?:alteration|renovation|remodel|alter\/repair)\b/i.test(hay) && !DROP_RE.test(hay)) {
    return { workClass: "alteration", keep: true, reason: "alteration with scope" };
  }

  if (KEEP_RE.test(hay)) {
    return { workClass: "alteration", keep: true, reason: "relevant scope keyword" };
  }

  return { workClass: "unknown", keep: false, reason: "no relevant work scope" };
}
