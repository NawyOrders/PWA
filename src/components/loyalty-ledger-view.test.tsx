import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoyaltyLedgerView } from "@/components/loyalty-ledger-view";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/loyalty/transactions",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const json = (data: unknown, status = 200, errors: unknown = null) =>
  new Response(JSON.stringify({ statusCode: status, isSuccess: status < 300, data, errors }), { status });

const tx = (id: string, delta: number, over: Record<string, unknown> = {}) => ({
  id,
  direction: delta > 0 ? "Credit" : "Debit",
  type: "OrderEarned",
  pointsDelta: delta,
  balanceAfter: 10,
  titleAr: `عملية ${id}`,
  titleEn: `tx ${id}`,
  orderNumber: null,
  createdAtUtc: "2026-11-01T00:00:00Z",
  createdAtLocal: "2026-11-01T13:45:00",
  referenceType: null,
  referenceId: null,
  ...over,
});

let routes: (path: string) => Response | Promise<Response>;
const toast = vi.fn();

beforeEach(() => {
  toast.mockClear();
  routes = () => json({ items: [], hasMore: false, nextCursor: null });
  Object.assign(ctx, {
    authFetch: vi.fn(async (path: string) => routes(path)),
    loyaltyEnabled: true,
    ready: true,
    lang: "ar",
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text),
    toast,
  });
});

describe("LoyaltyLedgerView", () => {
  it("shows an empty state when the ledger has nothing to show", async () => {
    render(<LoyaltyLedgerView />);
    expect(await screen.findByText("مفيش عمليات لسه")).toBeInTheDocument();
  });

  it("prints the tenant's own local stamp, never the UTC one", async () => {
    routes = () => json({ items: [tx("a", 30)], hasMore: false, nextCursor: null });
    render(<LoyaltyLedgerView />);
    expect(await screen.findByText(/1 نوفمبر · 13:45/)).toBeInTheDocument();
  });

  it("changing the filter restarts from page one and ignores a slow stale response", async () => {
    const resolvers: Record<string, (r: Response) => void> = {};
    routes = (path) => {
      if (path.includes("direction=ALL")) return new Promise<Response>((resolve) => { resolvers.ALL = resolve; });
      if (path.includes("direction=Debit")) return json({ items: [tx("d1", -5)], hasMore: false, nextCursor: null });
      return json({ items: [], hasMore: false, nextCursor: null });
    };
    render(<LoyaltyLedgerView />);
    fireEvent.click(screen.getByRole("button", { name: "مستخدمة" }));
    expect(await screen.findByText("عملية d1")).toBeInTheDocument();
    await act(async () => {
      resolvers.ALL(json({ items: [tx("a1", 50)], hasMore: false, nextCursor: null }));
    });
    expect(screen.queryByText("عملية a1")).toBeNull();
    const calls = (ctx.authFetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0] as string);
    expect(calls.some((p) => p.includes("direction=Debit") && !p.includes("cursor="))).toBe(true);
  });

  it("the type chips send the server's own type and restart the cursor", async () => {
    routes = (path) => {
      if (path.includes("type=ReferralBonus")) return json({ items: [tx("r1", 50, { type: "ReferralBonus" })], hasMore: false, nextCursor: null });
      return json({ items: [tx("a1", 30)], hasMore: false, nextCursor: null });
    };
    render(<LoyaltyLedgerView />);
    await screen.findByText("عملية a1");

    fireEvent.click(screen.getByRole("button", { name: "دعوة صديق" }));

    expect(await screen.findByText("عملية r1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "دعوة صديق" })).toHaveAttribute("aria-pressed", "true");
    const calls = (ctx.authFetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0] as string);
    expect(calls.some((path) => path.includes("type=ReferralBonus") && !path.includes("cursor="))).toBe(true);
  });

  it("load more sends the server cursor and appends the next page", async () => {
    routes = (path) =>
      path.includes("cursor=CUR1")
        ? json({ items: [tx("b", 5)], hasMore: false, nextCursor: null })
        : json({ items: [tx("a", 5)], hasMore: true, nextCursor: "CUR1" });
    render(<LoyaltyLedgerView />);
    await screen.findByText("عملية a");
    fireEvent.click(screen.getByRole("button", { name: "عرض المزيد" }));
    const next = await screen.findByText("عملية b");
    expect(within(next.closest("ul") as HTMLElement).getByText("عملية a")).toBeInTheDocument();
  });

  it("links an order-backed row to that order", async () => {
    routes = () =>
      json({ items: [tx("a", 5, { orderNumber: "20261215-0193", referenceType: "Order", referenceId: "order-9" })], hasMore: false, nextCursor: null });
    render(<LoyaltyLedgerView />);
    const link = await screen.findByRole("link", { name: /عملية a/ });
    // the row carries its origin so the details page can send the user back here
    expect(link).toHaveAttribute("href", "/orders/order-9?from=loyalty");
  });

  it("shows the program's empty state instead of calling the API when loyalty is off", async () => {
    ctx.loyaltyEnabled = false;
    render(<LoyaltyLedgerView />);
    expect(await screen.findByText("برنامج النقاط مش متاح دلوقتي")).toBeInTheDocument();
    expect(ctx.authFetch).not.toHaveBeenCalled();
  });
});
