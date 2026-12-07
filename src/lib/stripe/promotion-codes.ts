/**
 * Stripe native coupons + promotion codes for Procurity access discounts.
 * Coupons are looked up / created by metadata (pc_discount_level) — no env IDs required.
 */

import type Stripe from "stripe";

export const DISCOUNT_LEVELS = [25, 50, 75, 100] as const;
export type DiscountLevel = (typeof DISCOUNT_LEVELS)[number];

const META_KEY = "pc_discount_level";
const META_SOURCE = "pc_source";

export function isDiscountLevel(n: number): n is DiscountLevel {
  return (DISCOUNT_LEVELS as readonly number[]).includes(n);
}

function couponName(level: DiscountLevel) {
  return level === 100
    ? "Procurity IQ 100% off (full access)"
    : `Procurity IQ ${level}% off`;
}

/**
 * Ensure the 4 standard percent-off coupons exist (all plans / flexible).
 * - 25/50/75: duration once (first invoice)
 * - 100: duration forever (demo / free access via real checkout)
 */
export async function ensureDiscountCoupons(
  stripe: Stripe,
): Promise<Record<DiscountLevel, Stripe.Coupon>> {
  const listed = await stripe.coupons.list({ limit: 100 });
  const byLevel = new Map<number, Stripe.Coupon>();
  for (const c of listed.data) {
    if (c.deleted) continue;
    const level = Number(c.metadata?.[META_KEY]);
    if (isDiscountLevel(level) && !byLevel.has(level)) {
      byLevel.set(level, c);
    }
  }

  const out = {} as Record<DiscountLevel, Stripe.Coupon>;
  for (const level of DISCOUNT_LEVELS) {
    let coupon = byLevel.get(level);
    if (!coupon) {
      coupon = await stripe.coupons.create({
        percent_off: level,
        duration: level === 100 ? "forever" : "once",
        name: couponName(level),
        metadata: {
          [META_KEY]: String(level),
          [META_SOURCE]: "procurity_ensure",
        },
      });
    }
    out[level] = coupon;
  }
  return out;
}

/** Stable, high-redemption test codes (sk_test only) for conversion QA. */
export async function ensureTestModePromoCodes(
  stripe: Stripe,
  coupons: Record<DiscountLevel, Stripe.Coupon>,
): Promise<Record<DiscountLevel, string>> {
  const codes: Record<DiscountLevel, string> = {
    25: "PC25",
    50: "PC50",
    75: "PC75",
    100: "PC100",
  };
  const out = {} as Record<DiscountLevel, string>;

  for (const level of DISCOUNT_LEVELS) {
    const code = codes[level];
    const existing = await stripe.promotionCodes.list({
      code,
      limit: 1,
      active: true,
    });
    if (existing.data[0]) {
      out[level] = existing.data[0].code;
      continue;
    }
    try {
      const created = await createPromotionCode(stripe, {
        couponId: coupons[level].id,
        code,
        active: true,
        metadata: {
          [META_KEY]: String(level),
          [META_SOURCE]: "procurity_test_seed",
        },
      });
      out[level] = created.code;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(
        `[stripe] ensureTestModePromoCodes failed for ${code}:`,
        msg,
      );
      const again = await stripe.promotionCodes.list({ code, limit: 1 });
      if (again.data[0]) {
        out[level] = again.data[0].code;
      } else {
        throw err;
      }
    }
  }
  return out;
}

/**
 * Create a promotion code using the modern `promotion: { type, coupon }`
 * shape, falling back to legacy `coupon: id` when the account API version
 * rejects the nested object.
 */
export async function createPromotionCode(
  stripe: Stripe,
  opts: {
    couponId: string;
    code: string;
    active?: boolean;
    maxRedemptions?: number;
    metadata?: Record<string, string>;
  },
): Promise<Stripe.PromotionCode> {
  const base = {
    code: opts.code,
    active: opts.active ?? true,
    ...(opts.maxRedemptions != null
      ? { max_redemptions: opts.maxRedemptions }
      : {}),
    ...(opts.metadata ? { metadata: opts.metadata } : {}),
  };

  try {
    return await stripe.promotionCodes.create({
      ...base,
      promotion: { type: "coupon", coupon: opts.couponId },
    } as Stripe.PromotionCodeCreateParams);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const needsLegacy =
      /unknown parameter|promotion|invalid.*request/i.test(msg) ||
      (typeof err === "object" &&
        err !== null &&
        "code" in err &&
        String((err as { code?: string }).code) === "parameter_unknown");
    if (!needsLegacy) throw err;
    console.warn(
      "[stripe] promotionCodes.create nested `promotion` rejected; retrying with legacy `coupon`",
      msg,
    );
    return await stripe.promotionCodes.create({
      ...base,
      coupon: opts.couponId,
    } as unknown as Stripe.PromotionCodeCreateParams);
  }
}

export async function createProspectPromotionCode(
  stripe: Stripe,
  level: DiscountLevel,
  opts?: { code?: string; maxRedemptions?: number },
): Promise<Stripe.PromotionCode> {
  const coupons = await ensureDiscountCoupons(stripe);
  const coupon = coupons[level];
  const raw = (opts?.code || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
  const code =
    raw ||
    `PC${level}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  return createPromotionCode(stripe, {
    couponId: coupon.id,
    code,
    active: true,
    maxRedemptions: opts?.maxRedemptions ?? 1,
    metadata: {
      [META_KEY]: String(level),
      [META_SOURCE]: "procurity_admin",
    },
  });
}

export function isStripeTestMode(secretKey: string | undefined): boolean {
  return Boolean(secretKey?.startsWith("sk_test"));
}

/** Normalize a customer-entered access/promo code for lookup. */
export function normalizePromoCodeInput(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 40);
}

/**
 * Resolve an active Stripe Promotion Code by its customer-facing code string.
 * Returns null when missing / inactive / exhausted.
 */
export async function findActivePromotionCode(
  stripe: Stripe,
  rawCode: string,
): Promise<Stripe.PromotionCode | null> {
  const code = normalizePromoCodeInput(rawCode);
  if (!code) return null;
  const listed = await stripe.promotionCodes.list({
    code,
    active: true,
    limit: 1,
  });
  const promo = listed.data[0];
  if (!promo) return null;
  if (
    typeof promo.max_redemptions === "number" &&
    promo.times_redeemed >= promo.max_redemptions
  ) {
    return null;
  }
  return promo;
}

/** sessionStorage key so organic signup → later checkout still carries the code. */
export const PROMO_CODE_STORAGE_KEY = "pc_access_code";

export type PromoValidation = {
  valid: boolean;
  code: string | null;
  percentOff: number | null;
  duration: "once" | "repeating" | "forever" | null;
  description: string;
};

/** Human-readable discount line for UI (validate + settings). */
export function describePromotion(
  promo: Stripe.PromotionCode,
): PromoValidation {
  const code = promo.code;
  const coupon =
    typeof promo.promotion === "object" &&
    promo.promotion &&
    "coupon" in promo.promotion &&
    typeof (promo.promotion as { coupon?: unknown }).coupon === "object"
      ? ((promo.promotion as { coupon: Stripe.Coupon }).coupon as Stripe.Coupon)
      : typeof (promo as unknown as { coupon?: unknown }).coupon === "object"
        ? ((promo as unknown as { coupon: Stripe.Coupon }).coupon as Stripe.Coupon)
        : null;

  // Prefer expanded coupon; otherwise fall back to metadata level.
  let percentOff =
    typeof coupon?.percent_off === "number" ? coupon.percent_off : null;
  if (percentOff == null) {
    const fromMeta = Number(promo.metadata?.[META_KEY]);
    if (isDiscountLevel(fromMeta)) percentOff = fromMeta;
  }
  const duration =
    (coupon?.duration as PromoValidation["duration"]) ||
    (percentOff === 100 ? "forever" : percentOff != null ? "once" : null);

  let description = "Access discount applied";
  if (percentOff === 100) {
    description =
      duration === "forever"
        ? "100% off, full access"
        : "100% off your first invoice";
  } else if (percentOff != null) {
    description =
      duration === "forever"
        ? `${percentOff}% off, ongoing`
        : `${percentOff}% off your first invoice`;
  }

  return {
    valid: true,
    code,
    percentOff,
    duration,
    description,
  };
}

export async function validatePromotionCodeInput(
  stripe: Stripe | null,
  raw: string,
): Promise<PromoValidation> {
  const code = normalizePromoCodeInput(raw);
  if (!code) {
    return {
      valid: false,
      code: null,
      percentOff: null,
      duration: null,
      description: "",
    };
  }
  if (!stripe) {
    return {
      valid: false,
      code,
      percentOff: null,
      duration: null,
      description: "That code isn't valid, expired or used up",
    };
  }
  try {
    const promo = await findActivePromotionCode(stripe, code);
    if (!promo) {
      return {
        valid: false,
        code,
        percentOff: null,
        duration: null,
        description: "That code isn't valid, expired or used up",
      };
    }
    // Expand coupon when list didn't include it
    let enriched = promo;
    const couponRef =
      typeof (promo as unknown as { coupon?: string | Stripe.Coupon }).coupon ===
      "string"
        ? (promo as unknown as { coupon: string }).coupon
        : typeof promo.promotion === "object" &&
            promo.promotion &&
            "coupon" in promo.promotion &&
            typeof (promo.promotion as { coupon?: unknown }).coupon === "string"
          ? ((promo.promotion as { coupon: string }).coupon as string)
          : null;
    if (couponRef) {
      try {
        const coupon = await stripe.coupons.retrieve(couponRef);
        enriched = Object.assign(promo, { coupon }) as Stripe.PromotionCode;
      } catch {
        /* keep metadata-based describe */
      }
    }
    return describePromotion(enriched);
  } catch (err) {
    console.error("[stripe] validatePromotionCodeInput", err);
    return {
      valid: false,
      code,
      percentOff: null,
      duration: null,
      description: "That code isn't valid, expired or used up",
    };
  }
}

/** Diagnostics for admin promos page. */
export async function diagnoseTestPromoCodes(stripe: Stripe): Promise<{
  mode: "test" | "live";
  coupons: { level: DiscountLevel; id: string; duration: string }[];
  codes: {
    code: string;
    level: DiscountLevel;
    exists: boolean;
    active: boolean;
    id: string | null;
  }[];
  seedError: string | null;
}> {
  const mode = isStripeTestMode(process.env.STRIPE_SECRET_KEY)
    ? "test"
    : "live";
  let seedError: string | null = null;
  let coupons: Record<DiscountLevel, Stripe.Coupon>;
  try {
    coupons = await ensureDiscountCoupons(stripe);
  } catch (err) {
    seedError = err instanceof Error ? err.message : String(err);
    return {
      mode,
      coupons: [],
      codes: DISCOUNT_LEVELS.map((level) => ({
        code: `PC${level}`,
        level,
        exists: false,
        active: false,
        id: null,
      })),
      seedError,
    };
  }

  const codesWanted: Record<DiscountLevel, string> = {
    25: "PC25",
    50: "PC50",
    75: "PC75",
    100: "PC100",
  };
  const codes = [];
  for (const level of DISCOUNT_LEVELS) {
    const code = codesWanted[level];
    try {
      const listed = await stripe.promotionCodes.list({ code, limit: 1 });
      const hit = listed.data[0];
      codes.push({
        code,
        level,
        exists: Boolean(hit),
        active: Boolean(hit?.active),
        id: hit?.id ?? null,
      });
    } catch (err) {
      seedError = err instanceof Error ? err.message : String(err);
      codes.push({
        code,
        level,
        exists: false,
        active: false,
        id: null,
      });
    }
  }

  return {
    mode,
    coupons: DISCOUNT_LEVELS.map((level) => ({
      level,
      id: coupons[level].id,
      duration: coupons[level].duration,
    })),
    codes,
    seedError,
  };
}
