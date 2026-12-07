import { z } from "zod";
import { validateSignCopy } from "./sign-copy";

export const SIGN_STYLES = [
  "channel_letters",
  "halo_lit",
  "monument",
  "pylon",
  "blade",
  "cabinet",
  "dimensional",
  "window_graphics",
  "wayfinding",
] as const;

export const SIGN_STYLE_LABELS: Record<(typeof SIGN_STYLES)[number], string> = {
  channel_letters: "Channel letters",
  halo_lit: "Halo-lit letters",
  monument: "Monument",
  pylon: "Pylon",
  blade: "Blade",
  cabinet: "Cabinet",
  dimensional: "Dimensional letters",
  window_graphics: "Window graphics",
  wayfinding: "Wayfinding and interior",
};

export const ROLES = [
  "owner",
  "tenant",
  "property_manager",
  "contractor",
  "designer",
] as const;

export const RENT_OPTIONS = ["landlord_approves", "i_own", "not_sure"] as const;
export const PERMIT_OPTIONS = [
  "not_started",
  "submitted",
  "approved",
  "not_sure",
] as const;
export const PLACE_OPTIONS = ["exterior", "interior"] as const;
export const LIGHTING_OPTIONS = [
  "none",
  "internal",
  "halo",
  "external",
] as const;
export const MOUNT_OPTIONS = [
  "brick",
  "stucco",
  "metal",
  "glass",
  "wood",
  "concrete",
  "ground",
  "not_sure",
] as const;
export const MATERIAL_OPTIONS = [
  "aluminum",
  "acrylic",
  "stainless",
  "brass",
  "wood",
  "pvc",
  "not_sure",
] as const;
export const FINISH_OPTIONS = [
  "painted",
  "brushed",
  "polished",
  "matte",
  "not_sure",
] as const;
export const COLOR_OPTIONS = [
  "black",
  "white",
  "silver",
  "navy",
  "blue",
  "red",
  "orange",
  "gold",
  "green",
  "brand",
] as const;
export const CONDITION_OPTIONS = [
  "salt_air",
  "high_wind",
  "heavy_snow",
  "full_sun",
  "busy_sidewalk",
  "historic",
] as const;
export const ACCESS_OPTIONS = [
  "ground",
  "ladder",
  "lift",
  "crane",
  "not_sure",
] as const;
export const HOURS_OPTIONS = [
  "business_hours",
  "nights_weekends",
  "empty_site",
] as const;
export const BUDGET_OPTIONS = [
  "under_5k",
  "5k_15k",
  "15k_40k",
  "40k_100k",
  "over_100k",
  "not_sure",
] as const;
export const VISIT_OPTIONS = ["yes", "no", "not_sure"] as const;

const email = z.string().trim().email("Enter a valid email");
const phone = z
  .string()
  .trim()
  .min(7, "Enter a phone number")
  .max(40, "Phone is too long");

export const signSchema = z
  .object({
    style: z.enum(SIGN_STYLES, { message: "Choose a sign style" }),
    place: z.enum(PLACE_OPTIONS, { message: "Choose where the sign goes" }),
    copy: z.string().trim().max(200).optional().default(""),
    width: z.string().trim().max(40).optional().default(""),
    height: z.string().trim().max(40).optional().default(""),
    depth: z.string().trim().max(40).optional().default(""),
    unit: z.enum(["in", "ft"]).default("ft"),
    quantity: z.coerce.number().int().min(1).max(99).default(1),
    lighting: z.enum(LIGHTING_OPTIONS).optional().default("none"),
    mount: z.enum(MOUNT_OPTIONS).optional().default("not_sure"),
    heightAboveGround: z.string().trim().max(40).optional().default(""),
    powerNearby: z
      .enum(["yes", "no", "not_sure"])
      .optional()
      .default("not_sure"),
    removeExisting: z.boolean().optional().default(false),
    /** Customize-screen extras (all optional; admin + email show when present) */
    fontStyle: z.string().trim().max(40).optional().default(""),
    faceMaterial: z.string().trim().max(40).optional().default(""),
    letterMount: z.string().trim().max(40).optional().default(""),
    haloTemp: z.string().trim().max(20).optional().default(""),
    baseMaterial: z.string().trim().max(40).optional().default(""),
    faces: z.string().trim().max(8).optional().default(""),
    foundation: z.boolean().optional().default(false),
    shape: z.string().trim().max(40).optional().default(""),
    bracketStyle: z.string().trim().max(40).optional().default(""),
    retainerColor: z.string().trim().max(40).optional().default(""),
    vinylType: z.string().trim().max(40).optional().default(""),
    ada: z.boolean().optional().default(false),
    notes: z.string().trim().max(800).optional().default(""),
    customizedFrom: z.string().trim().max(80).optional().default(""),
    /** Client IndexedDB key for logo blob before submit */
    logoFileId: z.string().trim().max(80).optional().default(""),
    logoFileName: z.string().trim().max(200).optional().default(""),
    logoMime: z.string().trim().max(80).optional().default(""),
    logoSize: z.coerce.number().int().min(0).max(10_485_760).optional().default(0),
    /** Server storage id after quote submit */
    logoStorageId: z.string().trim().max(80).optional().default(""),
  })
  .superRefine((sign, ctx) => {
    const copyErr = validateSignCopy(sign.copy || "");
    if (copyErr) {
      ctx.addIssue({
        code: "custom",
        path: ["copy"],
        message: copyErr,
      });
    }
  });

export const quoteDraftSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  company: z.string().trim().max(160).optional().default(""),
  email,
  phone,
  address: z.string().trim().min(5, "Enter the building street address").max(240),
  role: z.enum(ROLES).optional(),
  rent: z.enum(RENT_OPTIONS).optional(),
  permit: z.enum(PERMIT_OPTIONS).optional(),
  signs: z.array(signSchema).min(1, "Add at least one sign"),
  materials: z.array(z.enum(MATERIAL_OPTIONS)).default([]),
  finishes: z.array(z.enum(FINISH_OPTIONS)).default([]),
  colors: z.array(z.enum(COLOR_OPTIONS)).default([]),
  colorNotes: z.string().trim().max(400).optional().default(""),
  conditions: z.array(z.enum(CONDITION_OPTIONS)).default([]),
  access: z.enum(ACCESS_OPTIONS).optional(),
  installHours: z.enum(HOURS_OPTIONS).optional(),
  installBy: z.string().trim().optional().default(""),
  installFlexible: z.boolean().optional().default(false),
  budget: z.enum(BUDGET_OPTIONS).optional(),
  siteVisit: z.enum(VISIT_OPTIONS).optional(),
  consent: z.literal(true, {
    message: "Confirm you agree before sending",
  }),
  /** Honeypot — bots fill this; API returns a fake success */
  website: z.string().max(200).optional().default(""),
  source: z.string().trim().max(80).optional().default("commercial"),
});

export type QuoteDraft = z.infer<typeof quoteDraftSchema>;
export type QuoteSign = z.infer<typeof signSchema>;

export function validateStep(
  step: 1 | 2 | 3 | 4,
  data: Partial<Omit<QuoteDraft, "consent">> & { consent?: boolean },
): { ok: true } | { ok: false; errors: Record<string, string>; first: string } {
  const errors: Record<string, string> = {};

  if (step === 1) {
    const r = quoteDraftSchema.pick({
      name: true,
      email: true,
      phone: true,
      address: true,
    }).safeParse(data);
    if (!r.success) {
      for (const i of r.error.issues) {
        const k = String(i.path[0] ?? "form");
        if (!errors[k]) errors[k] = i.message;
      }
    }
  }

  if (step === 2) {
    if (!data.signs?.length) {
      errors.signs = "Add at least one sign";
    } else {
      data.signs.forEach((s, idx) => {
        const r = signSchema.safeParse(s);
        if (!r.success) {
          for (const i of r.error.issues) {
            const k = `signs.${idx}.${String(i.path[0] ?? "style")}`;
            if (!errors[k]) errors[k] = i.message;
          }
        }
      });
    }
  }

  if (step === 4) {
    const flexible = Boolean(data.installFlexible);
    if (!flexible && !(data.installBy && data.installBy.trim())) {
      errors.installBy = "Pick an install-by date or mark it flexible";
    }
    if (data.consent !== true) {
      errors.consent = "Confirm you agree before sending";
    }
  }

  const keys = Object.keys(errors);
  if (!keys.length) return { ok: true };
  return { ok: false, errors, first: keys[0]! };
}

export function emptySign(
  style?: (typeof SIGN_STYLES)[number],
): QuoteSign {
  return {
    style: style ?? "channel_letters",
    place: "exterior",
    copy: "",
    width: "",
    height: "",
    depth: "",
    unit: "ft",
    quantity: 1,
    lighting: "none",
    mount: "not_sure",
    heightAboveGround: "",
    powerNearby: "not_sure",
    removeExisting: false,
    fontStyle: "",
    faceMaterial: "",
    letterMount: "",
    haloTemp: "",
    baseMaterial: "",
    faces: "",
    foundation: false,
    shape: "",
    bracketStyle: "",
    retainerColor: "",
    vinylType: "",
    ada: false,
    notes: "",
    customizedFrom: "",
    logoFileId: "",
    logoFileName: "",
    logoMime: "",
    logoSize: 0,
    logoStorageId: "",
  };
}

export function emptyDraft(
  style?: (typeof SIGN_STYLES)[number],
): Omit<QuoteDraft, "consent"> & { consent: boolean } {
  return {
    name: "",
    company: "",
    email: "",
    phone: "",
    address: "",
    role: undefined,
    rent: undefined,
    permit: undefined,
    signs: [emptySign(style)],
    materials: [],
    finishes: [],
    colors: [],
    colorNotes: "",
    conditions: [],
    access: undefined,
    installHours: undefined,
    installBy: "",
    installFlexible: false,
    budget: undefined,
    siteVisit: undefined,
    consent: false,
    website: "",
    source: "commercial",
  };
}
