import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrderTrackingScreen } from "@/components/order-tracking-screen";
import type { OrderUpdateEvent } from "@/lib/order-events";

// The hub's bus, captured so a test can push an event the way the provider does
const bus = vi.hoisted(() => ({ listeners: new Set<(event: unknown) => void>() }));
vi.mock("@/lib/order-events", async (original) => {
  const actual = await original<typeof import("@/lib/order-events")>();
  return {
    ...actual,
    subscribeOrderUpdates: (listener: (event: unknown) => void) => {
      bus.listeners.add(listener);
      return () => {
        bus.listeners.delete(listener);
      };
    },
  };
});

const jsonResponse = (data: unknown) =>
  new Response(JSON.stringify({ statusCode: 200, isSuccess: true, data, errors: null }), { status: 200 });

const steps = [
  { stepNumber: 1, key: "Confirmed", titleAr: "تم التأكيد", titleEn: "Confirmed", isCompleted: true, isCurrent: false, completedAtUtc: null, completedAtLocal: null },
  { stepNumber: 2, key: "Preparing", titleAr: "جار التحضير", titleEn: "Preparing", isCompleted: true, isCurrent: false, completedAtUtc: null, completedAtLocal: null },
  { stepNumber: 3, key: "OnTheWay", titleAr: "في الطريق", titleEn: "On the way", isCompleted: false, isCurrent: true, completedAtUtc: null, completedAtLocal: null },
  { stepNumber: 4, key: "Delivered", titleAr: "تم التوصيل", titleEn: "Delivered", isCompleted: false, isCurrent: false, completedAtUtc: null, completedAtLocal: null },
];

const trackingPayload = (over: Record<string, unknown> = {}) => ({
  orderId: "order-1",
  orderNumber: "#ORD-20261204-0005",
  status: "Preparing",
  isTerminal: false,
  items: [],
  steps,
  subTotal: 70,
  deliveryFee: 0,
  discountAmount: 0,
  vatAmount: null,
  total: 70,
  paymentBanner: null,
  ...over,
});

function push(event: Partial<OrderUpdateEvent> & { orderId: string }) {
  const full: OrderUpdateEvent = {
    eventId: `e-${Math.random()}`,
    orderNumber: null,
    status: "OutForDelivery",
    paymentStatus: null,
    requiresPaymentProofAction: false,
    rejectionReason: null,
    ...event,
  };
  act(() => {
    bus.listeners.forEach((listener) => listener(full));
  });
}

function trackingCalls() {
  const fetch = ctx.authFetch as unknown as { mock: { calls: unknown[][] } };
  return fetch.mock.calls.filter((call) => String(call[0]).includes("/tracking")).length;
}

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
  OrderTrackingView: ({
    backHref,
    backLabel,
    tracking,
  }: {
    backHref: string;
    backLabel: string;
    tracking: { status: string | null; steps: { isCompleted: boolean }[] };
  }) => (
    <div>
      <a href={backHref}>{backLabel}</a>
      <span data-testid="tracked-status">{tracking.status ?? ""}</span>
      <span data-testid="steps-done">{tracking.steps.filter((step) => step.isCompleted).length}</span>
    </div>
  ),
}));

beforeEach(() => {
  bus.listeners.clear();
  nav.search = "";
  Object.assign(ctx, {
    authFetch: vi.fn(async () => jsonResponse(trackingPayload())),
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

describe("OrderTrackingScreen — a pushed update refreshes the order on screen", () => {
  // The coalescing window is a timer, so these tests own the clock: nothing in
  // them waits on wall time, and a slow runner cannot change the outcome
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Under a fake clock the promises still settle on their own; only timers are
  // frozen, so the load is flushed rather than awaited through a polling helper
  async function flush(times = 16) {
    for (let i = 0; i < times; i += 1) {
      await act(async () => {
        await Promise.resolve();
      });
    }
  }

  async function ready() {
    render(<OrderTrackingScreen orderId="order-1" />);
    await flush();
    expect(screen.getByRole("link", { name: "العودة لطلباتي" })).toBeInTheDocument();
    expect(bus.listeners.size).toBe(1);
  }

  async function advance(ms = 1000) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
    await flush(4);
  }

  it("refetches tracking once for an event that names this order", async () => {
    await ready();
    const before = trackingCalls();

    push({ orderId: "order-1", status: "OutForDelivery" });
    await advance();

    expect(trackingCalls()).toBe(before + 1);
  });

  it("coalesces a burst of events for the same order into one refetch", async () => {
    await ready();
    const before = trackingCalls();

    push({ orderId: "order-1", status: "Preparing" });
    push({ orderId: "order-1", status: "OutForDelivery", paymentStatus: "Paid" });
    push({ orderId: "order-1", status: "Closed" });
    await advance();

    expect(trackingCalls()).toBe(before + 1);
    // And nothing else follows on its own: no polling behind the screen
    await advance(5000);
    expect(trackingCalls()).toBe(before + 1);
  });

  it("ignores an event for a different order", async () => {
    await ready();
    const before = trackingCalls();

    push({ orderId: "order-9", status: "Closed" });
    push({ orderId: "another", orderNumber: "#ORD-20261204-9999" });
    await advance(5000);
    expect(trackingCalls()).toBe(before);

    // The harness itself works: a matching event on the same screen does refetch
    push({ orderId: "order-1", status: "OutForDelivery" });
    await advance();
    expect(trackingCalls()).toBe(before + 1);
  });

  it("matches the order by the number the event carries", async () => {
    await ready();
    const before = trackingCalls();

    push({ orderId: "something-else", orderNumber: "#ORD-20261204-0005", status: "Closed" });
    await advance();

    expect(trackingCalls()).toBe(before + 1);
  });

  it("stops listening when the order is finished", async () => {
    ctx.authFetch = vi.fn(async () => jsonResponse(trackingPayload({ status: "Closed", isTerminal: true })));

    render(<OrderTrackingScreen orderId="order-1" />);
    await flush();
    expect(screen.getByRole("link", { name: "العودة لطلباتي" })).toBeInTheDocument();
    // The screen subscribes while it loads, then drops it once tracking says it is over
    expect(bus.listeners.size).toBe(0);
  });

  it("drops the subscription when the screen goes away", async () => {
    const { unmount } = render(<OrderTrackingScreen orderId="order-1" />);
    await flush();
    expect(bus.listeners.size).toBe(1);

    unmount();

    expect(bus.listeners.size).toBe(0);
  });
});

describe("OrderTrackingScreen — the push that raises the notification moves the bar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Under a fake clock the promises still settle on their own; only timers are
  // frozen, so the load is flushed rather than awaited through a polling helper
  async function flush(times = 16) {
    for (let i = 0; i < times; i += 1) {
      await act(async () => {
        await Promise.resolve();
      });
    }
  }

  async function ready() {
    render(<OrderTrackingScreen orderId="order-1" />);
    await flush();
    expect(screen.getByRole("link", { name: "العودة لطلباتي" })).toBeInTheDocument();
    expect(bus.listeners.size).toBe(1);
  }

  async function advance(ms = 1000) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
    await flush(4);
  }

  it("refetches for an event that names only the order, with no status of its own", async () => {
    await ready();
    const before = trackingCalls();

    // What the notifications provider emits for an order notification
    push({ orderId: "order-1", status: null });
    await advance();

    expect(trackingCalls()).toBe(before + 1);
  });

  it("advances the stepper from the event before the refetch answers", async () => {
    let release: (response: Response) => void = () => {};
    let reads = 0;
    ctx.authFetch = vi.fn(async (path: string) => {
      if (String(path).includes("/tracking")) {
        reads += 1;
        if (reads === 1) return jsonResponse(trackingPayload());
        return new Promise<Response>((resolve) => {
          release = resolve;
        });
      }
      return jsonResponse({ items: [] });
    });

    await ready();
    expect(screen.getByTestId("steps-done")).toHaveTextContent("2");
    expect(screen.getByTestId("tracked-status")).toHaveTextContent("Preparing");

    push({ orderId: "order-1", status: "OutForDelivery" });

    // The bar has moved before the round trip even starts
    expect(screen.getByTestId("steps-done")).toHaveTextContent("3");
    expect(screen.getByTestId("tracked-status")).toHaveTextContent("OutForDelivery");

    await advance();
    expect(reads).toBe(2);

    // And the server's own payload then has the last word
    await act(async () => {
      release(
        jsonResponse(
          trackingPayload({
            status: "OutForDelivery",
            steps: steps.map((step, index) => ({ ...step, isCompleted: index <= 3, isCurrent: false })),
          }),
        ),
      );
    });
    expect(screen.getByTestId("steps-done")).toHaveTextContent("4");
  });

  it("keeps reconciling an optimistic terminal status, then stops", async () => {
    let release: (response: Response) => void = () => {};
    let reads = 0;
    ctx.authFetch = vi.fn(async (path: string) => {
      if (String(path).includes("/tracking")) {
        reads += 1;
        if (reads === 1) return jsonResponse(trackingPayload());
        return new Promise<Response>((resolve) => {
          release = resolve;
        });
      }
      return jsonResponse({ items: [] });
    });

    await ready();

    push({ orderId: "order-1", status: "Closed" });
    expect(screen.getByTestId("steps-done")).toHaveTextContent("4");

    // The refetch still happens, so the watch is reconciled and only then ends
    await advance();
    expect(reads).toBe(2);

    await act(async () => {
      release(jsonResponse(trackingPayload({ status: "Closed", isTerminal: true })));
    });
    await flush();
    expect(bus.listeners.size).toBe(0);
  });
});
