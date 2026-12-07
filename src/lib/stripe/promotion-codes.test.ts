import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { createPromotionCode } from "./promotion-codes";

describe("createPromotionCode", () => {
  it("uses nested promotion shape when Stripe accepts it", async () => {
    const create = mock.fn(async (params: Record<string, unknown>) => {
      assert.ok(params.promotion);
      assert.equal(
        (params.promotion as { coupon: string }).coupon,
        "coup_new",
      );
      return { id: "promo_1", code: "PC100" };
    });
    const stripe = {
      promotionCodes: { create },
    } as unknown as import("stripe").default;

    const out = await createPromotionCode(stripe, {
      couponId: "coup_new",
      code: "PC100",
    });
    assert.equal(out.code, "PC100");
    assert.equal(create.mock.callCount(), 1);
  });

  it("falls back to legacy coupon: id when nested promotion is rejected", async () => {
    let attempt = 0;
    const create = mock.fn(async (params: Record<string, unknown>) => {
      attempt += 1;
      if (attempt === 1) {
        const err = new Error("Received unknown parameter: promotion");
        (err as { code?: string }).code = "parameter_unknown";
        throw err;
      }
      assert.equal(params.coupon, "coup_legacy");
      assert.equal(params.promotion, undefined);
      return { id: "promo_2", code: "PC25" };
    });
    const stripe = {
      promotionCodes: { create },
    } as unknown as import("stripe").default;

    const out = await createPromotionCode(stripe, {
      couponId: "coup_legacy",
      code: "PC25",
      maxRedemptions: 10,
    });
    assert.equal(out.code, "PC25");
    assert.equal(create.mock.callCount(), 2);
  });
});
