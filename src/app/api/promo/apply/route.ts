import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { upsertUser } from "@/lib/db/store";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import {
  describePromotion,
  findActivePromotionCode,
  normalizePromoCodeInput,
} from "@/lib/stripe/promotion-codes";
import { clientIp, rateLimitOk } from "@/lib/teaser/rate-limit";

/**
 * Apply an access code for a signed-in user:
 * - with an active Stripe subscription → attach promotion to the subscription
 * - without → return checkout URL via /api/stripe/checkout semantics (caller redirects)
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = clientIp(request);
  if (!rateLimitOk(`promo-apply:${user.id}:${ip}`, 8, 60_000)) {
    return NextResponse.json(
      { error: "Too many tries. Wait a minute." },
      { status: 429 },
    );
  }

  if (user.promotionCode) {
    return NextResponse.json(
      {
        error: `You already have a code applied (${user.promotionCode}).`,
        applied: user.promotionCode,
      },
      { status: 409 },
    );
  }

  let raw = "";
  try {
    const body = (await request.json()) as { code?: string };
    raw = typeof body.code === "string" ? body.code : "";
  } catch {
    raw = "";
  }
  const code = normalizePromoCodeInput(raw);
  if (!code) {
    return NextResponse.json(
      { error: "Enter an access code." },
      { status: 400 },
    );
  }

  if (!stripeConfigured()) {
    // Demo / no Stripe: still record the code locally so UI can show it.
    await upsertUser({
      firebaseUid: user.firebaseUid,
      email: user.email,
      promotionCode: code,
    });
    return NextResponse.json({
      demo: true,
      applied: code,
      description: "Code saved (Stripe not configured on this environment).",
      needsCheckout: user.plan === "trial" && !user.stripeSubscriptionId,
    });
  }

  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Billing is unavailable right now." },
      { status: 503 },
    );
  }

  let promo;
  try {
    promo = await findActivePromotionCode(stripe, code);
  } catch (err) {
    console.error("[promo/apply] lookup", err);
    return NextResponse.json(
      { error: "Could not verify that access code. Try again." },
      { status: 502 },
    );
  }
  if (!promo) {
    return NextResponse.json(
      { error: "That code isn't valid, expired or used up." },
      { status: 400 },
    );
  }

  const described = describePromotion(promo);

  if (user.stripeSubscriptionId) {
    try {
      await stripe.subscriptions.update(user.stripeSubscriptionId, {
        discounts: [{ promotion_code: promo.id }],
        metadata: {
          promotionCode: promo.code,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Stripe rejected the code";
      console.error("[promo/apply] subscription update", err);
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    await upsertUser({
      firebaseUid: user.firebaseUid,
      email: user.email,
      promotionCode: promo.code,
    });
    return NextResponse.json({
      applied: promo.code,
      description: described.description,
      percentOff: described.percentOff,
      via: "subscription",
    });
  }

  // No subscription yet — client should POST /api/stripe/checkout with the code.
  await upsertUser({
    firebaseUid: user.firebaseUid,
    email: user.email,
    promotionCode: promo.code,
  });
  return NextResponse.json({
    applied: promo.code,
    description: described.description,
    percentOff: described.percentOff,
    needsCheckout: true,
  });
}
