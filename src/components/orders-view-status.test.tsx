import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrdersView } from "@/components/orders-view";
import { customerOrders } from "@/lib/tenant-orders";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const row = (orderId: string, orderNumber: string, status: string) =>
  ({
    orderId,
    orderNumber,
    status,
    fulfilmentType: "Delivery",
    total: 70,
    createdAtUtc: "2026-12-04T00:48:53.41838+00:00",
    paymentMethod: "InstaPay",
    paymentStatus: "PaymentConfirmed",
    branchId: null,
  }) as never;

beforeEach(() => {
  const orders = customerOrders(
    [row("01a23e86-8683-78b2-8a55-5a12f81baaf2", "#ORD-20261204-0005", "OutForDelivery"), row("01a23e12-f885-7520-9650-085c9b9800e2", "#ORD-20261204-0002", "Completed")],
    "ar",
  );
  Object.assign(ctx, {
    addItem: vi.fn(),
    productById: () => undefined,
    toast: vi.fn(),
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text),
    lang: "ar",
    orders,
  });
});

describe("OrdersView — the status it prints is the tenant's own", () => {
  it("prints the API status on the card, not a two-state guess", () => {
    render(<OrdersView />);
    expect(screen.getByText("في الطريق إليك")).toBeInTheDocument();
    expect(screen.getByText("تم التوصيل")).toBeInTheDocument();
    expect(screen.queryByText("قيد التحضير")).not.toBeInTheDocument();
  });

  it("prints the order number as a Latin identifier, isolated from the RTL line", () => {
    render(<OrdersView />);
    const numbers = screen.getAllByText("#ORD-20261204-0005");
    expect(numbers.length).toBeGreaterThan(0);
    for (const number of numbers) {
      expect(number.tagName.toLowerCase()).toBe("bdi");
      expect(number).toHaveAttribute("dir", "ltr");
    }
  });
});
