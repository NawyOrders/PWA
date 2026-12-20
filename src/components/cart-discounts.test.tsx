<<<<<<< HEAD
import { render, screen, waitFor } from "@testing-library/react";
=======
import { act, render, screen, waitFor } from "@testing-library/react";
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CartDiscounts } from "@/components/cart-discounts";

<<<<<<< HEAD
const ctx: Record<string, unknown> = {};

=======
// The component reads everything from the app context; each test states the
// loyalty facts it wants and asserts the row the customer sees.
const ctx: Record<string, unknown> = {};
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

const json = (data: unknown) =>
<<<<<<< HEAD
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
=======
  new Response(JSON.stringify({ statusCode: 200, isSuccess: true, data, errors: null }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const reward = (over: Record<string, unknown> = {}) => ({
  id: "reward-1",
  titleAr: "خصم 40 جنيه",
  titleEn: "40 EGP off",
  descriptionAr: null,
  descriptionEn: null,
  imageUrl: null,
  rewardType: "FixedDiscountVoucher",
  pointsCost: 400,
  menuItemId: null,
  itemSizeId: null,
  discountValue: 40,
  maxDiscountAmount: null,
  minOrderSubTotal: null,
  redemptionValidityDays: 30,
  isUnlocked: true,
  isCustomerLimitReached: false,
  pointsNeeded: 0,
  progressPercentage: 100,
  ...over,
});

const dashboard = (over: Record<string, unknown> = {}) => ({
  isLoyaltyEnabled: true,
  programNameAr: "نقاطي",
  programNameEn: "My points",
  currencyValuePerPoint: 0.1,
  minPointsToRedeem: 200,
  allowStackingWithCoupons: true,
  currentPointsBalance: 450,
  currencyEquivalentAmount: 45,
  lifetimePointsEarned: 900,
  availableVouchersCount: 0,
  referralCode: null,
  pointsExpireAtUtc: null,
  tier: null,
  nextRewardProgress: null,
  rewards: [reward()],
  howToEarnMethods: [],
  streak: null,
  recentTransactions: [],
  ...over,
});

const redemption = (over: Record<string, unknown> = {}) => ({
  id: "redemption-new",
  rewardId: "reward-1",
  titleAr: "خصم 40 جنيه",
  titleEn: "40 EGP off",
  rewardType: "FixedDiscountVoucher",
  pointsSpent: 400,
  menuItemId: null,
  itemSizeId: null,
  discountValue: 40,
  maxDiscountAmount: null,
  minOrderSubTotal: null,
  status: "Available",
  expiresAtUtc: null,
  redeemedAtUtc: "2026-12-20T00:00:00Z",
  ...over,
});

const setRewardRedemptionId = vi.fn();
let redeemCalls: Array<{ path: string; key: string | null }> = [];

function loyaltyFetch(options: {
  dashboardBody: unknown;
  vouchers?: unknown[];
  redeemBody?: unknown;
  redeemStatus?: number;
}) {
  return vi.fn(async (path: string, init?: RequestInit) => {
    if (path.includes("/loyalty/dashboard")) return json(options.dashboardBody);
    if (path.includes("/loyalty/redemptions")) return json(options.vouchers ?? []);
    if (path.includes("/redeem")) {
      redeemCalls.push({
        path,
        key: new Headers(init?.headers).get("Idempotency-Key"),
      });
      if (options.redeemStatus && options.redeemStatus >= 400) {
        return new Response(
          JSON.stringify({ isSuccess: false, errors: { "Loyalty.InsufficientPoints": "no" } }),
          { status: options.redeemStatus, headers: { "Content-Type": "application/json" } },
        );
      }
      return json(options.redeemBody ?? { redemption: redemption(), remainingPointsBalance: 50 });
    }
    return json({});
  });
}

function context(over: Record<string, unknown> = {}) {
  Object.assign(ctx, {
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce(
        (out, [key, value]) => out.replaceAll(`{${key}}`, String(value)),
        text,
      ),
    lang: "ar",
    coupon: null,
    applyCoupon: vi.fn(async () => ({ ok: true })),
    clearCoupon: vi.fn(),
    subtotal: 360,
    loyaltyEnabled: true,
    loggedIn: true,
    authFetch: loyaltyFetch({ dashboardBody: dashboard() }),
    rewardRedemptionId: null,
    setRewardRedemptionId,
    checkoutTotals: { couponDiscountAmount: 0 },
    ...over,
  });
}

beforeEach(() => {
  redeemCalls = [];
  setRewardRedemptionId.mockClear();
  context();
});

describe("CartDiscounts — using points from the cart", () => {
  it("offers the exchange when the balance covers the program's reward", async () => {
    context({ authFetch: loyaltyFetch({ dashboardBody: dashboard() }) });
    render(<CartDiscounts />);

    const row = await screen.findByText(/استخدم 400 نقطة لخصم 40/);
    expect(row).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "استخدام" })).toBeInTheDocument();
  });

  it("redeems the points with an Idempotency-Key and applies the new voucher", async () => {
    const user = userEvent.setup();
    const fetch = loyaltyFetch({ dashboardBody: dashboard() });
    context({ authFetch: fetch });
    render(<CartDiscounts />);

    await user.click(await screen.findByRole("button", { name: "استخدام" }));

    await waitFor(() => expect(redeemCalls).toHaveLength(1));
    expect(redeemCalls[0].path).toContain("/loyalty/rewards/reward-1/redeem");
    expect(redeemCalls[0].key).toBeTruthy();
    await waitFor(() => expect(setRewardRedemptionId).toHaveBeenCalledWith("redemption-new"));
  });

  it("shows the real gap instead of a dead button when the balance is below the minimum", async () => {
    context({
      authFetch: loyaltyFetch({
        dashboardBody: dashboard({ currentPointsBalance: 120, rewards: [reward({ pointsCost: 400 })] }),
      }),
    });
    render(<CartDiscounts />);

    expect(await screen.findByText(/عندك 120 نقطة، فاضل 80/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "استخدام" })).not.toBeInTheDocument();
  });

  it("asks a signed-out customer to sign in, with no redeem control", async () => {
    context({ loggedIn: false });
    render(<CartDiscounts />);

    expect(await screen.findByText("سجّل دخولك عشان تستخدم نقاطك")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "استخدام" })).not.toBeInTheDocument();
  });

  it("does not offer points on top of a coupon when the program forbids stacking", async () => {
    context({
      coupon: "SAVE50",
      authFetch: loyaltyFetch({
        dashboardBody: dashboard({ allowStackingWithCoupons: false }),
      }),
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
    });
    render(<CartDiscounts />);

    expect(
<<<<<<< HEAD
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
=======
      await screen.findByText("ما ينفعش تستخدم نقاط مع كود خصم في نفس الطلب"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/استخدم 400 نقطة لخصم/)).not.toBeInTheDocument();
  });

  it("still lists a voucher the customer already claimed, and removes it on request", async () => {
    const user = userEvent.setup();
    const claimed = redemption({
      id: "redemption-old",
      pointsSpent: 300,
      discountValue: 30,
      titleAr: "قسيمة خصم 30 جنيه",
      titleEn: "30 EGP voucher",
    });
    context({
      rewardRedemptionId: "redemption-old",
      authFetch: loyaltyFetch({ dashboardBody: dashboard(), vouchers: [claimed] }),
    });
    render(<CartDiscounts />);

    expect(await screen.findByText("قسيمة خصم 30 جنيه")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "إزالة" }));
    expect(setRewardRedemptionId).toHaveBeenCalledWith(null);
  });

  it("keeps the row honest when the redemption call fails", async () => {
    const user = userEvent.setup();
    context({
      authFetch: loyaltyFetch({ dashboardBody: dashboard(), redeemStatus: 422 }),
    });
    render(<CartDiscounts />);

    await user.click(await screen.findByRole("button", { name: "استخدام" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("مقدرناش نستخدم النقاط"),
    );
    expect(setRewardRedemptionId).not.toHaveBeenCalled();
  });

  it("takes the applied voucher off the order when a coupon forbids stacking", async () => {
    context({
      coupon: "SAVE50",
      rewardRedemptionId: "redemption-old",
      authFetch: loyaltyFetch({
        dashboardBody: dashboard({ allowStackingWithCoupons: false }),
        vouchers: [redemption({ id: "redemption-old" })],
      }),
    });
    render(<CartDiscounts />);

    expect(
      await screen.findByText("ما ينفعش تستخدم نقاط مع كود خصم في نفس الطلب"),
    ).toBeInTheDocument();
    await waitFor(() => expect(setRewardRedemptionId).toHaveBeenCalledWith(null));
  });

  it("does not nag about the balance while a voucher is already applied", async () => {
    context({
      rewardRedemptionId: "redemption-old",
      authFetch: loyaltyFetch({
        dashboardBody: dashboard({ currentPointsBalance: 50 }),
        vouchers: [redemption({ id: "redemption-old" })],
      }),
    });
    render(<CartDiscounts />);

    expect(await screen.findByText("خصم 40 جنيه")).toBeInTheDocument();
    expect(screen.queryByText(/فاضل/)).not.toBeInTheDocument();
  });

  it("hides the points block entirely when the tenant has loyalty off", async () => {
    context({ loyaltyEnabled: false });
    render(<CartDiscounts />);
    await act(async () => undefined);
    expect(screen.queryByText(/نقطة/)).not.toBeInTheDocument();
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
  });
});
