import { NextResponse } from "next/server";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import {
  normalizePromoCodeInput,
  validatePromotionCodeInput,
} from "@/lib/stripe/promotion-codes";
import { clientIp, rateLimitOk } from "@/lib/teaser/rate-limit";

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimitOk(`promo-validate:${ip}`, 10, 60_000)) {
    return NextResponse.json(
      { valid: false, description: "Too many tries. Wait a minute." },
      { status: 429 },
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
    return NextResponse.json({
      valid: false,
      code: null,
      percentOff: null,
      duration: null,
      description: "",
    });
  }

  const stripe = stripeConfigured() ? getStripe() : null;
  const result = await validatePromotionCodeInput(stripe, code);
  return NextResponse.json(result);
}
