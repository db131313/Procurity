/**
 * Central commercial-use classifier for map / dashboard / teaser data.
 * Unknown use (no evidence) is dropped — never default to commercial.
 */

export type UseClass =
  | "commercial"
  | "mixed"
  | "industrial"
  | "institutional"
  | "residential"
  | "unknown";

export type ClassifyUseInput = {
  occupancy?: string | null;
  buildingType?: string | null;
  permitType?: string | null;
  workType?: string | null;
  description?: string | null;
  useGroup?: string | null;
  jobType?: string | null;
  cost?: number | null;
};

export type ClassifyUseResult = {
  use: UseClass;
  keep: boolean;
  reason: string;
};

/** Large apartment-only buildings stay out until flipped on. */
export const INCLUDE_MULTIFAMILY = false;

function wb(pattern: string): RegExp {
  return new RegExp(`(?:^|[^a-z0-9])(?:${pattern})(?:[^a-z0-9]|$)`, "i");
}

const RESIDENTIAL_RE = wb(
  [
    "1[-\\s]?family",
    "2[-\\s]?family",
    "3[-\\s]?family",
    "single[-\\s]?family",
    "two[-\\s]?family",
    "three[-\\s]?family",
    "duplex",
    "townhouse",
    "town[-\\s]?home",
    "condo(?:minium)?",
    "co[-\\s]?op(?:erative)?(?:\\s+unit)?",
    "dwelling",
    "adu\\b|accessory\\s+dwelling",
    "apartment(?:s)?(?:[-\\s]?only)?",
    "multi[-\\s]?family(?:\\s+housing)?(?:[-\\s]?only)?",
    "r[-\\s]?1\\b",
    "r[-\\s]?2\\b",
    "r[-\\s]?3\\b",
    "r[-\\s]?4\\b",
    "residential",
    "homeowner",
  ].join("|"),
);

const HOMEOWNER_WORK_RE = wb(
  "deck|fence|pool|driveway|roof(?:ing)?|shed|garage\\s+door|patio",
);

const COMMERCIAL_RE = wb(
  [
    "commercial",
    "retail",
    "store(?:front)?",
    "restaurant",
    "bar\\b",
    "office",
    "bank\\b",
    "hotel",
    "motel",
    "hospital",
    "clinic",
    "medical",
    "school",
    "university",
    "church",
    "assembly",
    "warehouse",
    "industrial",
    "factory",
    "manufactur",
    "parking\\s+garage|garage\\s*\\(parking\\)",
    "gas\\s+station",
    "shopping\\s+center",
    "mixed[-\\s]?use",
    "tenant\\s+fit[-\\s]?out",
    "tenant\\s+improvement",
    "fit[-\\s]?out",
    "sign(?:age)?",
    "facade|façade",
    "canopy",
    "awning",
    "mercantile",
    "business",
    "comm(?:ercial)?\\b",
  ].join("|"),
);

/** Avoid false residential hits on "Home Depot", "Warehouse", "Non-Residential", etc. */
function hasResidentialSignal(hay: string): boolean {
  // Strip commercial negation / brand phrases before residential matching
  const scrubbed = hay
    .replace(/\bnon[-\s]?residential\b/gi, " ")
    .replace(/\bhome\s+depot\b/gi, " ")
    .replace(/\bhome\s+goods\b/gi, " ")
    .replace(/\bwarehouse\b/gi, " ");
  return RESIDENTIAL_RE.test(scrubbed);
}

function hasCommercialSignal(hay: string): boolean {
  if (/\bnon[-\s]?residential\b/i.test(hay)) return true;
  // NYC DOB building_type "Other" = not 1/2/3 family (commercial / other)
  if (/\bother\b/i.test(hay) && !RESIDENTIAL_RE.test(hay.replace(/\bother\b/gi, " "))) {
    // only treat lone "other" building type as commercial when paired with building_type context
    // handled via occupancy/buildingType fields below in classifyUse
  }
  return COMMERCIAL_RE.test(hay);
}

function classifyOneUseGroup(token: string): UseClass | null {
  const g = token.trim().toUpperCase();
  if (!g) return null;
  if (/^R-?[1-4]\b/.test(g) || g === "R") return "residential";
  if (/^A-?[1-5]?\b/.test(g)) return "institutional";
  if (/^B\b/.test(g)) return "commercial";
  if (/^E\b/.test(g)) return "institutional";
  if (/^F-?[12]?\b/.test(g)) return "industrial";
  if (/^H-?[1-5]?\b/.test(g)) return "industrial";
  if (/^I-?[1-4]?\b/.test(g)) return "institutional";
  if (/^M\b/.test(g)) return "commercial";
  if (/^S-?[12]?\b/.test(g)) return "industrial";
  if (/^U\b/.test(g)) return "industrial";
  return null;
}

/** SF and others join groups with commas ("R-2,B") — mixed keeps. */
function classFromUseGroup(raw: string): UseClass | null {
  const g = raw.trim().toUpperCase();
  if (!g) return null;
  const parts = g.split(/[,/;|]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    const classes = parts
      .map(classifyOneUseGroup)
      .filter((c): c is UseClass => c != null);
    const hasRes = classes.includes("residential");
    const hasNonRes = classes.some((c) => c !== "residential");
    if (hasRes && hasNonRes) return "mixed";
    if (hasRes) return "residential";
    if (hasNonRes) return classes.find((c) => c !== "residential") ?? "commercial";
    return null;
  }
  return classifyOneUseGroup(g);
}

export function classifyUse(input: ClassifyUseInput): ClassifyUseResult {
  const parts = [
    input.occupancy,
    input.buildingType,
    input.permitType,
    input.workType,
    input.description,
    input.useGroup,
    input.jobType,
  ]
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter(Boolean);
  const hay = parts.join(" ").toLowerCase();
  const useGroup = String(input.useGroup ?? input.occupancy ?? "").trim();

  if (!hay) {
    return { use: "unknown", keep: false, reason: "no use data" };
  }

  // Explicit non-residential class labels (Seattle permitclassmapped, etc.)
  if (/\bnon[-\s]?residential\b/i.test(hay)) {
    return { use: "commercial", keep: true, reason: "non-residential class" };
  }

  // NYC DOB building_type "Other" is not commercial evidence by itself.
  // Keep only when description / other fields prove commercial (or mixed-use).
  const bt = String(input.buildingType ?? "").trim();
  const occ = String(input.occupancy ?? "").trim();
  const otherOnly =
    (/^other$/i.test(bt) || /^other$/i.test(occ)) &&
    !hasCommercialSignal(hay.replace(/\bother\b/gi, " "));
  if (otherOnly) {
    const withoutOther = hay.replace(/\bother\b/gi, " ").trim();
    if (hasResidentialSignal(withoutOther)) {
      return {
        use: "residential",
        keep: false,
        reason: "Other building type with residential signal",
      };
    }
    return {
      use: "unknown",
      keep: false,
      reason: "Other/Other without commercial evidence",
    };
  }

  const ug = classFromUseGroup(useGroup);
  if (ug === "mixed") {
    return { use: "mixed", keep: true, reason: `${useGroup} mixed use group` };
  }
  if (ug === "residential") {
    if (!INCLUDE_MULTIFAMILY) {
      return { use: "residential", keep: false, reason: `${useGroup || "R"} use group` };
    }
  }

  const res = hasResidentialSignal(hay);
  const com = hasCommercialSignal(hay);

  // Homeowner work on a dwelling with no commercial words
  if (
    HOMEOWNER_WORK_RE.test(hay) &&
    res &&
    !com
  ) {
    return {
      use: "residential",
      keep: false,
      reason: "homeowner work on dwelling",
    };
  }

  if (res && com) {
    // Explicit mixed-use language keeps; otherwise residential beats
    // generic commercial words (sign, alteration, commercial permit, etc.).
    if (/\bmixed[-\s]?use\b/i.test(hay)) {
      return { use: "mixed", keep: true, reason: "mixed-use" };
    }
    return {
      use: "residential",
      keep: false,
      reason: "residential beats commercial keywords",
    };
  }

  if (res && !com) {
    if (!INCLUDE_MULTIFAMILY && /multi[-\s]?family|apartment/i.test(hay)) {
      return { use: "residential", keep: false, reason: "multifamily / apartment-only" };
    }
    return { use: "residential", keep: false, reason: "residential keyword" };
  }

  if (ug && ug !== "residential" && ug !== "unknown") {
    return {
      use: ug,
      keep: true,
      reason: `${useGroup} use group`,
    };
  }

  if (com) {
    let use: UseClass = "commercial";
    if (/industrial|factory|warehouse|manufactur/i.test(hay)) use = "industrial";
    else if (/school|hospital|church|university|clinic|medical|assembly/i.test(hay))
      use = "institutional";
    else if (/mixed/i.test(hay)) use = "mixed";
    return {
      use,
      keep: true,
      reason: /sign/i.test(hay)
        ? "sign keyword"
        : /retail|store/i.test(hay)
          ? "retail keyword"
          : /tenant|fit.?out/i.test(hay)
            ? "tenant fit-out"
            : "commercial keyword",
    };
  }

  // Miami RESCOMM style
  if (/^c$|^commercial$/i.test(String(input.occupancy ?? "").trim())) {
    return { use: "commercial", keep: true, reason: "commercial occupancy code" };
  }
  if (/^r$|^residential$/i.test(String(input.occupancy ?? "").trim())) {
    return { use: "residential", keep: false, reason: "residential occupancy code" };
  }

  return { use: "unknown", keep: false, reason: "no use data" };
}

/** Map classifier class onto StandardOccupancy-compatible labels. */
export function useClassToOccupancy(use: UseClass): UseClass {
  return use;
}
