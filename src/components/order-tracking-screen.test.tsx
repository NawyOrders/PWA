import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderTrackingScreen } from "@/components/order-tracking-screen";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/orders/order-1/tracking",
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// The tracking screen hands the order to the tracking view; this stub keeps the test
// on the thing under test, which is where the back control points.
vi.mock("@/components/order-tracking-view", () => ({
  OrderTrackingView: ({ backHref, backLabel }: { backHref: string; backLabel: string }) => (
    <a href={backHref}>{backLabel}</a>
  ),
}));

beforeEach(() => {
  nav.search = "";
  Object.assign(ctx, {
    authFetch: vi.fn(async () => ({
      orderId: "order-1",
      orderNumber: "#ORD-20261204-0005",
      status: "OutForDelivery",
      isTerminal: false,
      items: [],
      steps: [],
      subTotal: 70,
      deliveryFee: 0,
      discountAmount: 0,
      vatAmount: null,
      total: 70,
      paymentBanner: null,
    })),
    lang: "ar",
    ready: true,
    t: (text: string) => text,
    orders: [
      {
        id: "#ORD-20261204-0005",
        orderId: "order-1",
        status: "preparing",
        apiStatus: "OutForDelivery",
        title: "توصيل",
        date: "",
        description: "",
        total: 70,
        image: "/images/burger.webp",
      },
    ],
  });
});

describe("OrderTrackingScreen — tracking has its own route and remembers the origin", () => {
  it("returns to the orders list by default", async () => {
    render(<OrderTrackingScreen orderId="order-1" />);
    expect(await screen.findByRole("link", { name: "العودة لطلباتي" })).toHaveAttribute("href", "/orders");
  });

  it("returns to the loyalty hub when the ledger sent the user here", async () => {
    nav.search = "?from=loyalty";
    render(<OrderTrackingScreen orderId="order-1" />);
    expect(await screen.findByRole("link", { name: "العودة لنقاطي" })).toHaveAttribute("href", "/loyalty");
  });

  it("returns to that order's details page when the details page sent the user here", async () => {
    nav.search = "?from=details";
    render(<OrderTrackingScreen orderId="order-1" />);
    expect(await screen.findByRole("link", { name: "العودة للتفاصيل" })).toHaveAttribute("href", "/orders/order-1");
  });
});
