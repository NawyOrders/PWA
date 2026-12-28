import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationsProvider } from "@/components/notifications-provider";
import { resetOrderUpdates, subscribeOrderUpdates, type OrderUpdateEvent } from "@/lib/order-events";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
// A live session is the only place the hub runs
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  authTransport: () => "live",
}));

// The hub itself, captured so a test can push what the server pushes
const hub = vi.hoisted(() => ({ options: null as null | { onItem: (item: unknown) => void } }));
vi.mock("@/lib/notifications-realtime", () => ({
  startCustomerNotificationHub: (options: { onItem: (item: unknown) => void }) => {
    hub.options = options;
    return { stop: () => Promise.resolve() };
  },
}));

const item = (over: Record<string, unknown> = {}) => ({
  notificationId: "n-1",
  source: "Personal",
  category: "Orders",
  type: "OrderStatusChanged",
  titleAr: "طلبك في الطريق",
  titleEn: "On the way",
  bodyAr: "طلبك خرج للتوصيل",
  bodyEn: "Out for delivery",
  isRead: false,
  referenceType: "Order",
  referenceId: "order-1",
  actionUrl: "/orders/order-1/tracking",
  metadata: null,
  createdAtUtc: "2026-12-28T10:00:00Z",
  createdAtLocal: "2026-12-28T12:00:00",
  ...over,
});

const received: OrderUpdateEvent[] = [];

beforeEach(() => {
  resetOrderUpdates();
  received.length = 0;
  subscribeOrderUpdates((event) => received.push(event));
  hub.options = null;
  Object.assign(ctx, {
    authFetch: vi.fn(async () => new Response(JSON.stringify({ statusCode: 200, isSuccess: true, data: { items: [], unreadCount: 0, nextCursor: null, hasMore: false }, errors: null }), { status: 200 })),
    customer: { customerId: "customer-1", phoneNumber: "+201012345678", fullName: "Omar", email: null },
    sessionStatus: "active",
    lang: "ar",
    toast: vi.fn(),
    t: (text: string) => text,
    getAccessToken: vi.fn(async () => "token"),
  });
});

describe("NotificationsProvider — an order notification also wakes the order's screen", () => {
  it("emits an order update for the order the notification references", async () => {
    render(
      <NotificationsProvider>
        <div />
      </NotificationsProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(hub.options).not.toBeNull();

    act(() => hub.options?.onItem(item()));

    expect(received).toHaveLength(1);
    expect(received[0].orderId).toBe("order-1");
    // A notification says what happened, never what the order's status is now
    expect(received[0].status).toBeNull();
    expect(received[0].eventId).toBe("notification:n-1");
  });

  it("reads the order out of the deep link when the reference is something else", async () => {
    render(
      <NotificationsProvider>
        <div />
      </NotificationsProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });

    act(() => hub.options?.onItem(item({ referenceType: "Payment", referenceId: "pay-9", actionUrl: "/orders/ORD-7/upload-proof" })));

    expect(received).toHaveLength(1);
    expect(received[0].orderId).toBe("ORD-7");
  });

  it("emits nothing for a notification that is not about an order", async () => {
    render(
      <NotificationsProvider>
        <div />
      </NotificationsProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });

    act(() => hub.options?.onItem(item({ referenceType: "Promo", referenceId: "promo-1", actionUrl: "/offers" })));

    expect(received).toHaveLength(0);
  });

  it("does not repeat the same notification's event", async () => {
    render(
      <NotificationsProvider>
        <div />
      </NotificationsProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      hub.options?.onItem(item());
      hub.options?.onItem(item());
    });

    expect(received).toHaveLength(1);
  });
});
