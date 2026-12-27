import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoyaltyRewardsView } from "@/components/loyalty-rewards-view";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));

const reward = (over: Record<string, unknown> = {}) => ({
  id: "w1", titleAr: "برجر كلاسيك مجاني", titleEn: "Free burger", descriptionAr: null, descriptionEn: null,
  imageUrl: null, rewardType: "FreeMenuItem", pointsCost: 250, menuItemId: "m1", itemSizeId: null,
  discountValue: null, maxDiscountAmount: null, minOrderSubTotal: 100, redemptionValidityDays: 30,
  isUnlocked: true, isCustomerLimitReached: false, pointsNeeded: 0, progressPercentage: 100, ...over,
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ statusCode: status, isSuccess: status < 300, data, errors: null }), { status });

let pages: Record<string, Record<string, unknown>>;
let redeems: string[] = [];
const toast = vi.fn();
const refreshLoyalty = vi.fn(async () => {});

beforeEach(() => {
  toast.mockClear();
  refreshLoyalty.mockClear();
  redeems = [];
  pages = {};
  Object.assign(ctx, {
    authFetch: vi.fn(async (path: string, init?: RequestInit) => {
      if (path.includes("/redeem")) {
        redeems.push((init?.headers as Record<string, string>)["Idempotency-Key"]);
        return json({ redemption: { id: "r1" }, remainingPointsBalance: 70 });
      }
      const cursor = new URLSearchParams(path.split("?")[1] ?? "").get("cursor") ?? "";
      return json(pages[cursor]);
    }),
    loyaltyEnabled: true, ready: true, lang: "ar",
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text),
    toast,
    refreshLoyalty,
    loyaltyDashboard: { currencyValuePerPoint: 0.5 },
  });
  pages[""] = { isLoyaltyEnabled: true, currentPointsBalance: 320, minPointsToRedeem: 50, items: [reward()], nextCursor: "c1", hasMore: true };
  pages["c1"] = { isLoyaltyEnabled: true, currentPointsBalance: 320, minPointsToRedeem: 50, items: [reward({ id: "w2", titleAr: "كوبون توصيل", rewardType: "FreeDeliveryVoucher", pointsCost: 150 })], nextCursor: null, hasMore: false };
});

describe("LoyaltyRewardsView", () => {
  it("lists the catalog with the server's own balance and its cash value", async () => {
    render(<LoyaltyRewardsView />);

    expect(await screen.findByTestId("catalog-balance")).toHaveTextContent("320 نقطة");
    expect(screen.getByText("تعادل 160 ج.م")).toBeInTheDocument();
    expect(screen.getByText("برجر كلاسيك مجاني")).toBeInTheDocument();
    expect(screen.getByText("بحد أدنى 100 ج.م · صالحة 30 يوم")).toBeInTheDocument();
    expect(screen.getByText("متاحة للاستبدال الآن")).toBeInTheDocument();
  });

  it("marks a reward the balance cannot cover and never offers it", async () => {
    pages[""] = { ...pages[""], currentPointsBalance: 100, items: [reward()] };
    render(<LoyaltyRewardsView />);

    expect(await screen.findByText("باقي 150 نقطة")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "غير متاح بعد" })).toBeDisabled();
  });

  it("marks a reward the customer already took to its limit", async () => {
    pages[""] = { ...pages[""], items: [reward({ isCustomerLimitReached: true })] };
    render(<LoyaltyRewardsView />);

    expect(await screen.findByText("وصلت للحد الأقصى")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "غير متاح بعد" })).toBeDisabled();
  });

  it("pages the catalog by cursor", async () => {
    render(<LoyaltyRewardsView />);
    expect(await screen.findByText("برجر كلاسيك مجاني")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "عرض المزيد" }));

    expect(await screen.findByText("كوبون توصيل")).toBeInTheDocument();
    expect(screen.getByText("برجر كلاسيك مجاني")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "عرض المزيد" })).toBeNull();
  });

  it("redeems with one Idempotency-Key per intent, moves the balance and refreshes the shared dashboard", async () => {
    render(<LoyaltyRewardsView />);
    fireEvent.click(await screen.findByRole("button", { name: "استبدل الآن" }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith("تم الاستبدال، القسيمة في قسائمي", "info"));
    expect(redeems).toHaveLength(1);
    expect(redeems[0].length).toBeGreaterThan(8);
    await waitFor(() => expect(screen.getByTestId("catalog-balance")).toHaveTextContent("70 نقطة"));
    expect(refreshLoyalty).toHaveBeenCalled();
    expect(screen.getByText("القسيمة في قسائمي، استخدمها في السلة")).toBeInTheDocument();
  });

  it("shows the unavailable state and asks the API for nothing when the tenant has loyalty off", async () => {
    ctx.loyaltyEnabled = false;
    render(<LoyaltyRewardsView />);

    expect(screen.getByText("برنامج النقاط مش متاح دلوقتي")).toBeInTheDocument();
    expect(ctx.authFetch).not.toHaveBeenCalled();
  });

  it("offers a retry when the catalog cannot be loaded", async () => {
    let fail = true;
    ctx.authFetch = vi.fn(async () => (fail ? json(null, 500) : json(pages[""])));
    render(<LoyaltyRewardsView />);

    expect(await screen.findByText("تعذر تحميل المكافآت")).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    expect(await screen.findByText("برجر كلاسيك مجاني")).toBeInTheDocument();
  });
});
