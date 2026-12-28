import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeliveryView } from "@/components/delivery-view";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

// The summary is not under test here; what it is handed is
const summaryProps: Record<string, unknown>[] = [];
vi.mock("@/components/cart-summary", () => ({
  CartSummary: (props: Record<string, unknown>) => {
    summaryProps.push(props);
    return <div data-testid="summary" />;
  },
}));
vi.mock("@/components/location-picker", () => ({
  LocationPicker: ({ open }: { open: boolean }) => (
    <div data-testid="picker" data-open={String(open)} />
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/checkout/delivery",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const address = {
  id: "a1",
  title: "البيت",
  area: "سموحة",
  detail: "شارع فؤاد، عمارة 12",
  lat: 31.2,
  lng: 29.9,
};

beforeEach(() => {
  summaryProps.length = 0;
  Object.assign(ctx, {
    count: 1,
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text),
    lang: "ar",
    addresses: [],
    selectedAddressId: null,
    setFulfilment: vi.fn(),
    deliveryDetails: { building: "", floor: "", apartment: "", name: "", phone: "", instructions: "" },
    updateDeliveryDetails: vi.fn(),
    deliveryFee: null,
    checkoutQuote: null,
  });
});

describe("DeliveryView — an account with no address yet", () => {
  it("offers one clear action instead of a dead card, and holds the next step", () => {
    render(<DeliveryView />);

    const empty = screen.getByTestId("no-address");
    expect(empty).toHaveTextContent("لسه مفيش عنوان توصيل");
    // The sentence he complained about is gone
    expect(screen.queryByText("مفيش عنوان محدد لسه")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /أضف عنوان التوصيل/ }));
    expect(screen.getByTestId("picker")).toHaveAttribute("data-open", "true");

    // Nothing to deliver to, so the checkout cannot move on
    expect(summaryProps.at(-1)).toMatchObject({ ctaDisabled: true });
    expect(summaryProps.at(-1)?.note).toBe("ضيف عنوان التوصيل الأول عشان تكمل للدفع.");
  });

  it("drops the header links that only make sense once an address exists", () => {
    render(<DeliveryView />);

    expect(screen.queryByText("العناوين المحفوظة")).toBeNull();
    expect(screen.queryByText("تغيير العنوان")).toBeNull();
  });

  it("hides the building, floor and flat fields until there is an address", () => {
    render(<DeliveryView />);

    expect(screen.queryByText("رقم العمارة")).toBeNull();
    expect(screen.queryByText("الدور")).toBeNull();
    expect(screen.queryByText("رقم الشقة")).toBeNull();
  });
});

describe("DeliveryView — once the account has an address", () => {
  beforeEach(() => {
    Object.assign(ctx, { addresses: [address], selectedAddressId: "a1" });
  });

  it("shows the address in place of the button and lets the checkout continue", () => {
    render(<DeliveryView />);

    expect(screen.queryByTestId("no-address")).toBeNull();
    expect(screen.getByText("سموحة")).toBeInTheDocument();
    expect(screen.getByText("شارع فؤاد، عمارة 12")).toBeInTheDocument();
    expect(screen.getByText("تغيير العنوان")).toBeInTheDocument();
    expect(screen.getByText("العناوين المحفوظة")).toHaveAttribute("href", "/addresses");

    expect(summaryProps.at(-1)).toMatchObject({ ctaDisabled: false });
    expect(summaryProps.at(-1)?.note).toBe("هتختار طريقة الدفع في الخطوة الجاية.");
  });

  it("brings the building, floor and flat fields back with the address", () => {
    render(<DeliveryView />);

    expect(screen.getByText("رقم العمارة")).toBeInTheDocument();
    expect(screen.getByText("الدور")).toBeInTheDocument();
    expect(screen.getByText("رقم الشقة")).toBeInTheDocument();
  });
});
