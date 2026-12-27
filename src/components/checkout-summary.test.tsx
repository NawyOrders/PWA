import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BranchView } from "@/components/branch-view";
import { DeliveryView } from "@/components/delivery-view";

// Both checkout steps must render the cart's summary card and nothing of their
// own stacked above it, so the test watches the props they hand to that card.
const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/checkout/branch",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string | { pathname?: string };
    children: React.ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : String(href)} {...props}>
      {children}
    </a>
  ),
}));

const summaryProps: Record<string, unknown>[] = [];
vi.mock("@/components/cart-summary", () => ({
  CartSummary: (props: Record<string, unknown>) => {
    summaryProps.push(props);
    return null;
  },
}));
vi.mock("@/components/location-picker", () => ({ LocationPicker: () => null }));

beforeEach(() => {
  summaryProps.length = 0;
  Object.assign(ctx, {
    t: (text: string) => text,
    lang: "ar",
    count: 3,
    lines: [],
    productById: () => undefined,
    coupon: null,
    orderNote: "",
    applyCoupon: vi.fn(async () => ({ ok: true })),
    checkoutTotals: {
      source: "server",
      originalSubTotal: 360,
      deliveryFee: 30,
      couponDiscountAmount: 0,
      loyaltyDiscountAmount: 0,
      offerDiscountAmount: 0,
      totalSavingsAmount: 0,
      total: 390,
      vatAmount: 0,
      estimatedLoyaltyPoints: 0,
      appliedCoupon: null,
      appliedLoyaltyReward: null,
    },
    quoteLoading: false,
    branches: [
      { id: "b1", name: "فرع سموحة", address: "الإسكندرية", phone: "01000000000", open: true, workingHours: [] },
    ],
    selectedBranchId: "b1",
    selectBranch: vi.fn(),
    setFulfilment: vi.fn(),
    addresses: [],
    selectedAddressId: null,
    selectAddress: vi.fn(),
    addAddress: vi.fn(),
    toast: vi.fn(),
    deliveryDetails: { building: "", floor: "", apartment: "", name: "", phone: "", instructions: "" },
    updateDeliveryDetails: vi.fn(),
  });
});

describe("checkout sidebars — the cart's summary, nothing else", () => {
  // The voucher picker belongs on the checkout steps too, so a customer who
  // reloads there can still see and change the voucher the order will use.
  it("gives the branch step the cart card without items or the promo input, with the voucher picker", () => {
    render(<BranchView />);

    expect(summaryProps).toHaveLength(1);
    const props = summaryProps[0];
    expect(props.showItems).toBeFalsy();
    expect(props.showCoupon).toBe(false);
    expect(props.showLoyalty).toBe(true);
    expect(props.delivery).toBe(false);
    expect(props.ctaLabel).toBe("المتابعة للدفع");
  });

  it("gives the delivery step the same card, keeping its delivery row", () => {
    render(<DeliveryView />);

    expect(summaryProps).toHaveLength(1);
    const props = summaryProps[0];
    expect(props.showItems).toBeFalsy();
    expect(props.showCoupon).toBe(false);
    expect(props.showLoyalty).toBe(true);
    expect(props.delivery).not.toBe(false);
  });
});
