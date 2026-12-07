import type Stripe from "stripe";
import {
  getUserByEmail,
  getUserByStripeCustomerId,
  updateUserPlan,
  upsertUser,
} from "@/lib/db/store";
import type { PlanTier } from "@/lib/db/types";

function tierFromMetadata(meta?: Stripe.Metadata | null): PlanTier {
  const tier = meta?.tier;
  if (tier === "starter" || tier === "growth" || tier === "pro") return tier;
  return "pro";
}

function planFromSubscription(sub: Stripe.Subscription): PlanTier {
  const metaTier = tierFromMetadata(sub.metadata);
  if (metaTier !== "pro" || sub.metadata?.tier) return metaTier;
  // Fall back: map price id → tier via env
  const priceId =
    typeof sub.items.data[0]?.price?.id === "string"
      ? sub.items.data[0].price.id
      : "";
  if (
    priceId &&
    (priceId === process.env.STRIPE_PRICE_ID_STARTER ||
      priceId === process.env.STRIPE_PRICE_STARTER)
  ) {
    return "starter";
  }
  if (
    priceId &&
    (priceId === process.env.STRIPE_PRICE_ID_GROWTH ||
      priceId === process.env.STRIPE_PRICE_GROWTH)
  ) {
    return "growth";
  }
  if (
    priceId &&
    (priceId === process.env.STRIPE_PRICE_ID_PRO ||
      priceId === process.env.STRIPE_PRICE_PRO)
  ) {
    return "pro";
  }
  return "pro";
}

async function applyPlanForCustomer(
  customerId: string | null,
  plan: PlanTier,
  subscriptionId: string | null,
  email?: string | null,
  userId?: string | null,
  promotionCode?: string | null,
) {
  const stripeOpts = {
    customerId: customerId ?? undefined,
    subscriptionId,
    ...(promotionCode ? { promotionCode } : {}),
  };
  if (userId) {
    await updateUserPlan(userId, plan, stripeOpts);
    return;
  }
  if (customerId) {
    const byCustomer = await getUserByStripeCustomerId(customerId);
    if (byCustomer) {
      await updateUserPlan(byCustomer.id, plan, {
        customerId,
        subscriptionId,
        ...(promotionCode ? { promotionCode } : {}),
      });
      return;
    }
  }
  if (email) {
    const existing = await getUserByEmail(email);
    if (existing) {
      await updateUserPlan(existing.id, plan, {
        customerId: customerId ?? undefined,
        subscriptionId,
        ...(promotionCode ? { promotionCode } : {}),
      });
      return;
    }
    await upsertUser({
      firebaseUid: `stripe-${email.toLowerCase()}`,
      email: email.toLowerCase(),
      plan,
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscriptionId,
      ...(promotionCode ? { promotionCode } : {}),
    });
  }
}

function promoFromMeta(meta?: Stripe.Metadata | null): string | null {
  const raw = meta?.promotionCode;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

/** Shared Stripe webhook event handler (Checkout + subscription lifecycle). */
export async function handleStripeWebhookEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;

      // Job invoice one-time payments (PaymentProvider Checkout)
      if (
        session.mode === "payment" &&
        session.metadata?.kind === "job_invoice"
      ) {
        const { markInvoicePaidBySession } = await import("@/lib/jobs/store");
        const paymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : null;
        await markInvoicePaidBySession(session.id, paymentIntentId);
        break;
      }

      if (session.mode && session.mode !== "subscription") break;

      // Paid checkouts and $0 / no_payment_required (100% codes) both set the plan.
      const paidOk =
        session.payment_status === "paid" ||
        session.payment_status === "no_payment_required";
      if (!paidOk) break;

      const plan = tierFromMetadata(session.metadata);
      const email =
        session.metadata?.email ||
        session.customer_details?.email ||
        undefined;
      const customerId =
        typeof session.customer === "string" ? session.customer : null;
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : null;
      const userId = session.metadata?.userId ?? null;
      const promotionCode = promoFromMeta(session.metadata);
      await applyPlanForCustomer(
        customerId,
        plan,
        subscriptionId,
        email,
        userId,
        promotionCode,
      );
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const customerId =
        typeof sub.customer === "string" ? sub.customer : null;
      const active = ["active", "trialing", "past_due"].includes(sub.status);
      const plan: PlanTier = active ? planFromSubscription(sub) : "trial";
      const promotionCode = promoFromMeta(sub.metadata);
      await applyPlanForCustomer(
        customerId,
        plan,
        active ? sub.id : null,
        null,
        sub.metadata?.userId ?? null,
        promotionCode,
      );
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const customerId =
        typeof sub.customer === "string" ? sub.customer : null;
      await applyPlanForCustomer(customerId, "trial", null);
      break;
    }
    default:
      break;
  }
}
