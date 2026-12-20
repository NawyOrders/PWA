import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CartDiscounts } from "@/components/cart-discounts";

const ctx: Record<string, unknown> = {};

vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

const json = (data: unknown) =>
  new Response(
    JSON.stringify({ statusCode: 200, isSuccess: true, data, errors: null }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );

describe("CartDiscounts", () => {
  const applyCoupon = vi.fn();
  const clearCoupon = vi.fn();
  const setRewardRedemptionId = vi.fn();
  let redemptionsPayload: unknown[];
  let dashboardPayload: Record<string, unknown>;
  let redeemCalls: Array<{ path: string; idempotencyKey: string | null }>;

  beforeEach(() => {
    applyCoupon.mockReset();
    clearCoupon.mockReset();
    setRewardRedemptionId.mockReset();
    redeemCalls = [];
    redemptionsPayload = [];
    dashboardPayload = {
      isLoyaltyEnabled: true,
      programNameAr: "نقاطنا",
      programNameEn: "Points",
      currencyValuePerPoint: 0.1,
      minPointsToRedeem: 100,
      allowStackingWithCoupons: true,
      currentPointsBalance: 600,
      currencyEquivalentAmount: 60,
      lifetimePointsEarned: 600,
      availableVouchersCount: 0,
      referralCode: null,
      pointsExpireAtUtc: null,
      rewards: [
        {
          id: "reward-500",
          titleAr: "خصم 50 جنيه",
          titleEn: "50 EGP off",
          descriptionAr: null,
          descriptionEn: null,
          imageUrl: null,
          rewardType: "FixedDiscountVoucher",
          pointsCost: 500,
          menuItemId: null,
          itemSizeId: null,
          discountValue: 50,
          maxDiscountAmount: null,
          minOrderSubTotal: 100,
          redemptionValidityDays: 30,
          isUnlocked: true,
          isCustomerLimitReached: false,
          pointsNeeded: 0,
          progressPercentage: 100,
        },
      ],
    };

    Object.assign(ctx, {
      t: (text: string, vars?: Record<string, string | number>) =>
        Object.entries(vars ?? {}).reduce(
          (out, [key, value]) => out.replaceAll(`{${key}}`, String(value)),
          text,
        ),
      lang: "ar" as const,
      lines: [{ key: "beef|", productId: "beef-burger", qty: 2, price: 120 }],
      productById: () => undefined,
      fulfilment: "delivery",
      coupon: null,
      applyCoupon,
      clearCoupon,
      subtotal: 240,
      loyaltyEnabled: true,
      loggedIn: true,
      sessionStatus: "active",
      customer: { customerId: "cust-1", fullName: "Test", phoneNumber: "+201000000000", email: null },
      rewardRedemptionId: null,
      setRewardRedemptionId,
      checkoutTotals: {
        source: "server",
        originalSubTotal: 240,
        subTotal: 240,
        offerDiscountAmount: 0,
        couponDiscountAmount: 0,
        loyaltyDiscountAmount: 0,
        totalDiscountAmount: 0,
        totalSavingsAmount: 0,
        deliveryFee: 20,
        vatAmount: 0,
        total: 260,
        estimatedLoyaltyPoints: 0,
        appliedCoupon: null,
        appliedLoyaltyReward: null,
      },
      authFetch: vi.fn(async (path: string, init?: RequestInit) => {
        if (path.includes("/loyalty/redemptions")) return json(redemptionsPayload);
        if (path.includes("/loyalty/dashboard")) return json(dashboardPayload);
        if (path.includes("/loyalty/rewards/") && path.includes("/redeem")) {
          const headers = new Headers(init?.headers);
          redeemCalls.push({
            path,
            idempotencyKey: headers.get("Idempotency-Key"),
          });
          return json({
            redemption: {
              id: "redemption-new-1",
              rewardId: "reward-500",
              titleAr: "خصم 50 جنيه",
              titleEn: "50 EGP off",
              rewardType: "FixedDiscountVoucher",
              pointsSpent: 500,
              menuItemId: null,
              itemSizeId: null,
              discountValue: 50,
              maxDiscountAmount: null,
              minOrderSubTotal: 100,
              status: "Available",
              expiresAtUtc: null,
              redeemedAtUtc: "2026-12-01T00:00:00Z",
            },
            remainingPointsBalance: 100,
          });
        }
        return json({});
      }),
    });
  });

  it("redeems an unlocked dashboard reward with an Idempotency-Key and applies the new redemption", async () => {
    const user = userEvent.setup();
    render(<CartDiscounts />);

    expect(
      await screen.findByText("استبدل 500 نقطة لخصم (-50 جنيه)"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "استخدام" }));

    await waitFor(() => expect(redeemCalls).toHaveLength(1));
    expect(redeemCalls[0].path).toContain("/api/v1/loyalty/rewards/reward-500/redeem");
    expect(redeemCalls[0].idempotencyKey).toBeTruthy();
    expect(setRewardRedemptionId).toHaveBeenCalledWith(
      "redemption-new-1",
      expect.objectContaining({ id: "redemption-new-1", pointsSpent: 500 }),
    );
  });

  it("renders the applied coupon row with discount amount and clears it on click", async () => {
    const user = userEvent.setup();
    Object.assign(ctx, {
      coupon: "SAVE90",
      checkoutTotals: {
        ...(ctx.checkoutTotals as Record<string, unknown>),
        couponDiscountAmount: 40,
      },
    });
    render(<CartDiscounts />);

    expect(
      await screen.findByText("الكود SAVE90 مطبق (-40 جنيه)"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "إزالة الكود" }));
    expect(clearCoupon).toHaveBeenCalledTimes(1);
  });

  it("submits promo code through applyCoupon", async () => {
    const user = userEvent.setup();
    applyCoupon.mockResolvedValue({ ok: true });
    render(<CartDiscounts />);

    await user.type(screen.getByLabelText("كود الخصم"), "SAVE50");
    await user.click(screen.getByRole("button", { name: "تطبيق" }));

    await waitFor(() => expect(applyCoupon).toHaveBeenCalledWith("SAVE50"));
  });
});
