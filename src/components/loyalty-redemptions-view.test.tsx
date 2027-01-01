import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoyaltyRedemptionsView } from "@/components/loyalty-redemptions-view";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));

const voucher = (over: Record<string, unknown> = {}) => ({
  id: "v1", rewardId: "w1", titleAr: "قسيمة الخصم", titleEn: "Discount voucher", rewardType: "FixedDiscountVoucher",
  pointsSpent: 200, menuItemId: null, itemSizeId: null, discountValue: 50, maxDiscountAmount: null,
  minOrderSubTotal: 150, status: "Available", expiresAtUtc: null, redeemedAtUtc: "2026-11-20T10:00:00Z",
  appliedOrderId: null, appliedDiscountAmount: null, appliedAtUtc: null, consumedAtUtc: null, refundedAtUtc: null, ...over,
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ statusCode: status, isSuccess: status < 300, data, errors: null }), { status });

let byStatus: Record<string, unknown>;

beforeEach(() => {
  byStatus = {
    Available: [voucher(), voucher({ id: "v2", titleAr: "توصيل مجاني", rewardType: "FreeDeliveryVoucher", pointsSpent: 150, discountValue: null, minOrderSubTotal: null })],
    AppliedToOrder: [voucher({
      id: "v3", status: "AppliedToOrder", titleAr: "برجر كلاسيك مجاني", rewardType: "FreeMenuItem",
      appliedOrderId: "10512", appliedDiscountAmount: 35, appliedAtUtc: "2026-11-22T10:00:00Z",
    })],
    Consumed: [voucher({ id: "v4", status: "Consumed" })],
    Refunded: [voucher({ id: "v5", status: "Refunded" })],
  };
  Object.assign(ctx, {
    authFetch: vi.fn(async (path: string) => {
      const status = new URLSearchParams(path.split("?")[1] ?? "").get("status") ?? "";
      return json(byStatus[status] ?? []);
    }),
    loyaltyEnabled: true, ready: true, lang: "ar",
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text),
  });
});

describe("LoyaltyRedemptionsView", () => {
  it("asks for every status once so each tab can count what it holds", async () => {
    render(<LoyaltyRedemptionsView />);

    await waitFor(() => expect(screen.getByRole("tab", { name: "متاحة للاستخدام (2)" })).toBeInTheDocument());
    expect(screen.getByRole("tab", { name: "قيد الطلب (1)" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "مستخدمة (1)" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "مستردة (1)" })).toBeInTheDocument();
    const paths = (ctx.authFetch as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0] as string);
    expect(paths).toHaveLength(4);
  });

  it("opens on the available vouchers, each with its terms and a way into the cart", async () => {
    render(<LoyaltyRedemptionsView />);

    expect(await screen.findByText("قسيمة الخصم")).toBeInTheDocument();
    expect(screen.getByText("حد أدنى 150 ج.م · بدون تاريخ انتهاء")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "استخدم في السلة الآن" })[0]).toHaveAttribute("href", "/cart");
  });

  it("switches to the status the customer picked", async () => {
    render(<LoyaltyRedemptionsView />);
    await screen.findByText("قسيمة الخصم");

    fireEvent.click(screen.getByRole("tab", { name: "مستردة (1)" }));

    expect(await screen.findByText("تم استرجاع 200 نقطة لمحفظتك تلقائياً")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "مستردة (1)" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("استخدم في السلة الآن")).toBeNull();
  });

  it("says a status is empty instead of showing a blank list", async () => {
    byStatus.Consumed = [];
    render(<LoyaltyRedemptionsView />);
    await screen.findByText("قسيمة الخصم");

    fireEvent.click(screen.getByRole("tab", { name: "مستخدمة (0)" }));

    expect(await screen.findByText("مفيش قسائم في الحالة دي")).toBeInTheDocument();
  });

  it("offers a retry only when every status failed", async () => {
    let fail = true;
    ctx.authFetch = vi.fn(async (path: string) => {
      if (fail) return json(null, 500);
      const status = new URLSearchParams(path.split("?")[1] ?? "").get("status") ?? "";
      return json(byStatus[status] ?? []);
    });
    render(<LoyaltyRedemptionsView />);

    expect(await screen.findByText("تعذر تحميل القسائم")).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    expect(await screen.findByText("قسيمة الخصم")).toBeInTheDocument();
  });
});

describe("what a voucher took off the order", () => {
  it("shows the amount the server applied, not just the points it cost", async () => {
    render(<LoyaltyRedemptionsView />);
    await screen.findByText("قسيمة الخصم");
    fireEvent.click(screen.getByRole("tab", { name: "قيد الطلب (1)" }));
    const amount = await screen.findByTestId("voucher-applied-amount");
    expect(amount.textContent).toContain("35");
    expect(amount.textContent).toContain("ج.م");
  });

  it("says nothing about an amount when the server did not report one", async () => {
    render(<LoyaltyRedemptionsView />);
    await screen.findByText("قسيمة الخصم");
    expect(screen.queryByTestId("voucher-applied-amount")).toBeNull();
  });
});
