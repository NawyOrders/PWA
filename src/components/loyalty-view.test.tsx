import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoyaltyView } from "@/components/loyalty-view";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));

const reward = (over: Record<string, unknown> = {}) => ({
  id: "w1", titleAr: "قهوة مجانية", titleEn: "Free coffee", descriptionAr: null, descriptionEn: null, imageUrl: null,
  rewardType: "FreeMenuItem", pointsCost: 100, menuItemId: "m1", itemSizeId: null, discountValue: null,
  maxDiscountAmount: null, minOrderSubTotal: null, redemptionValidityDays: 30, isUnlocked: true,
  isCustomerLimitReached: false, pointsNeeded: 0, progressPercentage: 100, ...over,
});
const dashboard = (over: Record<string, unknown> = {}) => ({
  isLoyaltyEnabled: true, programNameAr: "نقاط", programNameEn: "Points", currencyValuePerPoint: 0.1, minPointsToRedeem: 50,
  allowStackingWithCoupons: false, currentPointsBalance: 250, currencyEquivalentAmount: 25, lifetimePointsEarned: 400,
  availableVouchersCount: 0, referralCode: "NAWY8F2K", pointsExpireAtUtc: null, tier: { currentTier: null, nextTier: null, pointsNeededForNextTier: 0, progressPercentage: 0 },
  nextRewardProgress: null, rewards: [reward()], howToEarnMethods: [], streak: { isEnabled: false, currentStreakCount: 0, currentBadgeNameAr: null, currentBadgeNameEn: null, nextMilestone: null },
  recentTransactions: [], ...over,
});
const json = (data: unknown, status = 200, errors: unknown = null) =>
  new Response(JSON.stringify({ statusCode: status, isSuccess: status < 300, data, errors }), { status });

let routes: (path: string, init?: RequestInit) => Response | Promise<Response>;
const toast = vi.fn();
beforeEach(() => {
  toast.mockClear();
  routes = (path) =>
    path.startsWith("/api/v1/loyalty/dashboard")
      ? json(dashboard())
      : path.startsWith("/api/v1/loyalty/redemptions")
        ? json([])
        : json({ items: [], hasMore: false, nextCursor: null });
  Object.assign(ctx, {
    authFetch: vi.fn(async (path: string, init?: RequestInit) => routes(path, init)),
    loyaltyEnabled: true, ready: true, lang: "ar", t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text),
    toast,
  });
});

describe("LoyaltyView", () => {
  it("shows the unavailable state and makes no request when the tenant has loyalty off", async () => {
    ctx.loyaltyEnabled = false;
    render(<LoyaltyView />);
    expect(screen.getByText("برنامج النقاط مش متاح دلوقتي")).toBeInTheDocument();
    expect(ctx.authFetch).not.toHaveBeenCalled();
  });

  it("shows the balance and the referral code from one dashboard call", async () => {
    render(<LoyaltyView />);
    expect(await screen.findByTestId("points-balance")).toHaveTextContent("250");
    expect(screen.getByText("NAWY8F2K")).toBeInTheDocument();
    const paths = (ctx.authFetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0] as string);
    expect(paths.filter((path) => path.startsWith("/api/v1/loyalty/dashboard"))).toHaveLength(1);
  });

  it("honours the server's runtime disable even though branding said enabled", async () => {
    routes = () => json(dashboard({ isLoyaltyEnabled: false }));
    render(<LoyaltyView />);
    expect(await screen.findByText("المطعم وقف برنامج النقاط.")).toBeInTheDocument();
    expect(screen.queryByTestId("points-balance")).toBeNull();
  });

  it("shows a retry on failure and recovers", async () => {
    let fail = true;
    routes = () => (fail ? json(null, 500, { x: "y" }) : json(dashboard()));
    render(<LoyaltyView />);
    expect(await screen.findByRole("alert")).toHaveTextContent("تعذر تحميل النقاط");
    fail = false;
    fireEvent.click(screen.getByText("إعادة المحاولة"));
    expect(await screen.findByTestId("points-balance")).toBeInTheDocument();
  });

  it("redeems with an Idempotency-Key, reuses it when the same reward is retried after a failure, then refreshes the balance", async () => {
    const keys: string[] = [];
    let attempt = 0;
    routes = (path, init) => {
      if (path.includes("/redeem")) {
        keys.push((init?.headers as Record<string, string>)["Idempotency-Key"]);
        return attempt++ === 0 ? json(null, 409, { "Idempotency.InProgress": "x" }) : json({ redemption: {}, remainingPointsBalance: 150 });
      }
      return path.startsWith("/api/v1/loyalty/dashboard") ? json(dashboard()) : json({ items: [reward()], hasMore: false, nextCursor: null });
    };
    render(<LoyaltyView />);
    await screen.findByTestId("points-balance");
    const button = await screen.findByRole("button", { name: "استبدال الآن" });
    fireEvent.click(button);
    await waitFor(() => expect(toast).toHaveBeenCalledWith("الطلب لسه بيتنفذ، استنى لحظة", "error"));
    fireEvent.click(await screen.findByRole("button", { name: "استبدال الآن" }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith("تم الاستبدال، القسيمة في قسائمي", "info"));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0].length).toBeGreaterThan(8);
  });

  it("a double tap while a redeem is in flight sends one request", async () => {
    let release: (r: Response) => void = () => {};
    let redeems = 0;
    routes = (path) => {
      if (path.includes("/redeem")) { redeems++; return new Promise<Response>((resolve) => { release = resolve; }); }
      return path.startsWith("/api/v1/loyalty/dashboard") ? json(dashboard()) : json({ items: [reward()], hasMore: false, nextCursor: null });
    };
    render(<LoyaltyView />);
    await screen.findByTestId("points-balance");
    const button = await screen.findByRole("button", { name: "استبدال الآن" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(redeems).toBe(1);
    await act(async () => { release(json({ redemption: {}, remainingPointsBalance: 1 })); });
  });

  it("locked and limit-reached rewards cannot be redeemed", async () => {
    routes = (path) =>
      path.startsWith("/api/v1/loyalty/dashboard")
        ? json(dashboard({ rewards: [reward({ isUnlocked: false, pointsNeeded: 40, progressPercentage: 60 }), reward({ id: "w2", isCustomerLimitReached: true })] }))
        : json({ items: [], hasMore: false, nextCursor: null });
    render(<LoyaltyView />);
    await screen.findByTestId("points-balance");
    await waitFor(() => expect(screen.getByRole("button", { name: "غير متاح بعد" })).toBeDisabled());
    expect(screen.getByRole("button", { name: "وصلت للحد الأقصى" })).toBeDisabled();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");
  });

  it("renders the tier and streak cards from the dashboard, with the streak's own deadline", async () => {
    routes = (path) =>
      path.startsWith("/api/v1/loyalty/dashboard")
        ? json(dashboard({
            tier: {
              currentTier: { code: "silver", nameAr: "المستوى الفضي", nameEn: "Silver", minLifetimePoints: 0, multiplier: 1.25 },
              nextTier: { code: "gold", nameAr: "ذهبي", nameEn: "Gold", minLifetimePoints: 1500, multiplier: 1.5 },
              pointsNeededForNextTier: 880,
              progressPercentage: 41,
              lifetimePointsEarned: 620,
            },
            streak: {
              isEnabled: true,
              currentStreakCount: 3,
              currentBadgeNameAr: "شعلة حماسية",
              currentBadgeNameEn: null,
              currentMultiplier: 1.25,
              freezeShieldsCount: 1,
              currentWindowDeadlineUtc: new Date(Date.now() + 2 * 86_400_000 + 6 * 3_600_000).toISOString(),
              nextMilestone: { requiredStreak: 5, ordersRemaining: 2, bonusPoints: 150 },
            },
          }))
        : json({ items: [], hasMore: false, nextCursor: null });
    render(<LoyaltyView />);

    expect(await screen.findByTestId("tier-card")).toHaveTextContent("المستوى الفضي");
    expect(screen.getByText("مضاعف النقاط الحالي: 1.25x")).toBeInTheDocument();
    expect(screen.getByTestId("tier-card")).toHaveTextContent("باقي 880 نقطة للترقية");
    expect(screen.getByTestId("streak-card")).toHaveTextContent("3 طلبات متتالية");
    expect(screen.getByText("1 درع حماية")).toBeInTheDocument();
    expect(screen.getByText("باقي 2 طلب للمحطة الجاية (+150 نقطة)")).toBeInTheDocument();
    expect(screen.getByText(/تنتهي خلال 2 يوم/)).toBeInTheDocument();
  });

  it("shares the invite code as a registration link where the browser can share", async () => {
    const share = vi.fn(async (_payload: { title: string; text: string; url: string }) => {});
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    render(<LoyaltyView />);
    await screen.findByTestId("points-balance");

    fireEvent.click(screen.getByRole("button", { name: "مشاركة الكود" }));

    await waitFor(() => expect(share).toHaveBeenCalled());
    const payload = share.mock.calls[0][0];
    expect(payload.url).toContain("/register?ref=NAWY8F2K");
    // @ts-expect-error the test installed the share sheet itself
    delete navigator.share;
  });

  it("renders server text as text, and drops non-https reward images", async () => {
    routes = (path) =>
      path.startsWith("/api/v1/loyalty/dashboard")
        ? json(dashboard({ rewards: [reward({ titleAr: "<img src=x onerror=alert(1)>", imageUrl: "javascript:alert(1)" })] }))
        : json({ items: [], hasMore: false, nextCursor: null });
    const { container } = render(<LoyaltyView />);
    await screen.findByTestId("points-balance");
    expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
});
