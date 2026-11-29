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
  routes = (path) => (path.startsWith("/api/v1/loyalty/dashboard") ? json(dashboard()) : json({}));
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
    expect(ctx.authFetch).toHaveBeenCalledTimes(1);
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
    fireEvent.click(screen.getByRole("tab", { name: "المكافآت" }));
    const button = await screen.findByRole("button", { name: "استبدل" });
    fireEvent.click(button);
    await waitFor(() => expect(toast).toHaveBeenCalledWith("الطلب لسه بيتنفذ، استنى لحظة", "error"));
    fireEvent.click(await screen.findByRole("button", { name: "استبدل" }));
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
    fireEvent.click(screen.getByRole("tab", { name: "المكافآت" }));
    const button = await screen.findByRole("button", { name: "استبدل" });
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
    fireEvent.click(screen.getByRole("tab", { name: "المكافآت" }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "استبدل" }).length).toBe(2));
    for (const b of screen.getAllByRole("button", { name: "استبدل" })) expect(b).toBeDisabled();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");
  });

  it("renders server text as text, and drops non-https reward images", async () => {
    routes = (path) =>
      path.startsWith("/api/v1/loyalty/dashboard")
        ? json(dashboard({ rewards: [reward({ titleAr: "<img src=x onerror=alert(1)>", imageUrl: "javascript:alert(1)" })] }))
        : json({ items: [], hasMore: false, nextCursor: null });
    const { container } = render(<LoyaltyView />);
    await screen.findByTestId("points-balance");
    fireEvent.click(screen.getByRole("tab", { name: "المكافآت" }));
    expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("history: changing the filter restarts from page one and ignores a slow stale response", async () => {
    const resolvers: Record<string, (r: Response) => void> = {};
    const tx = (id: string, delta: number) => ({ id, direction: delta > 0 ? "Credit" : "Debit", type: "OrderEarned", pointsDelta: delta, balanceAfter: 10, titleAr: `عملية ${id}`, titleEn: id, orderNumber: null, createdAtUtc: "2026-11-01T00:00:00Z" });
    routes = (path) => {
      if (path.startsWith("/api/v1/loyalty/dashboard")) return json(dashboard());
      if (path.includes("direction=ALL")) return new Promise<Response>((resolve) => { resolvers.ALL = resolve; });
      if (path.includes("direction=Debit")) return json({ items: [tx("d1", -5)], hasMore: false, nextCursor: null });
      return json({ items: [], hasMore: false, nextCursor: null });
    };
    render(<LoyaltyView />);
    await screen.findByTestId("points-balance");
    fireEvent.click(screen.getByRole("tab", { name: "السجل" }));
    fireEvent.click(screen.getByRole("button", { name: "مستخدمة" }));
    expect(await screen.findByText("عملية d1")).toBeInTheDocument();
    await act(async () => { resolvers.ALL(json({ items: [tx("a1", 50)], hasMore: false, nextCursor: null })); });
    expect(screen.queryByText("عملية a1")).toBeNull();
    const calls = (ctx.authFetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0] as string);
    expect(calls.some((p) => p.includes("direction=Debit") && !p.includes("cursor="))).toBe(true);
  });

  it("history: load more sends the server cursor", async () => {
    const page = (id: string, more: boolean) => json({ items: [{ id, direction: "Credit", type: "OrderEarned", pointsDelta: 5, balanceAfter: 5, titleAr: `ع${id}`, titleEn: id, orderNumber: "12", createdAtUtc: "2026-11-01T00:00:00Z" }], hasMore: more, nextCursor: more ? "CUR1" : null });
    routes = (path) => {
      if (path.startsWith("/api/v1/loyalty/dashboard")) return json(dashboard());
      return path.includes("cursor=CUR1") ? page("b", false) : page("a", true);
    };
    render(<LoyaltyView />);
    await screen.findByTestId("points-balance");
    fireEvent.click(screen.getByRole("tab", { name: "السجل" }));
    await screen.findByText("عa");
    fireEvent.click(screen.getByRole("button", { name: "عرض المزيد" }));
    const list = await screen.findByText("عb");
    expect(within(list.closest("ul") as HTMLElement).getByText("عa")).toBeInTheDocument();
  });
});
