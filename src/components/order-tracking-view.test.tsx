import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderTrackingView } from "@/components/order-tracking-view";
import type { CustomerOrderTracking } from "@/lib/orders-types";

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
vi.mock("@/components/leaflet-map", () => ({
  LeafletMap: ({ markers, interactive }: { markers: Array<{ id: string }>; interactive?: boolean }) => (
    <div data-testid="map" data-interactive={String(interactive)}>
      {markers.map((marker) => marker.id).join(",")}
    </div>
  ),
}));

// The exact shape of GET /api/v1/orders/{id}/tracking, as the tenant API returns it
const tracking = (over: Partial<CustomerOrderTracking> = {}): CustomerOrderTracking =>
  ({
    orderId: "order-1",
    orderNumber: "#ORD-20261204-0005",
    displayOrderNumber: "0005",
    status: "OutForDelivery",
    fulfilmentType: "Delivery",
    isActiveOrder: true,
    isTerminal: false,
    rejectionReason: null,
    cancellationReason: null,
    createdAtUtc: "2026-12-04T00:48:53Z",
    createdAtLocal: "2026-12-04T02:48:53",
    cancelledAtUtc: null,
    cancelledAtLocal: null,
    estimatedPrepMinutes: 20,
    estimatedPrepReadyAtUtc: null,
    estimatedDeliveryMinutes: 40,
    estimatedDeliveryAtUtc: null,
    estimatedArrivalMinMinutes: 25,
    estimatedArrivalMaxMinutes: 35,
    estimatedArrivalEarliestAtUtc: null,
    estimatedArrivalLatestAtUtc: null,
    remainingMinutes: 18,
    mapRoute: {
      branchId: "branch-1",
      branchNameAr: "محطة الرمل",
      branchNameEn: "Mahatet El Raml",
      branchAddress: "الإسكندرية: محطة الرمل",
      branchLatitude: 31.2,
      branchLongitude: 29.9,
      deliveryAddress: "1، 1 - ك - 1 - ةو",
      addressLabel: null,
      placeType: null,
      deliveryLatitude: 31.21,
      deliveryLongitude: 29.92,
    },
    items: [
      {
        orderItemId: "item-1",
        menuItemId: "menu-1",
        itemSizeId: null,
        itemName: "طاسة بيض بالجبنة",
        sizeName: null,
        quantity: 1,
        unitPrice: 70,
        lineTotal: 70,
        imageUrl: null,
        subtitleAr: null,
        subtitleEn: null,
      },
    ],
    steps: [
      { stepNumber: 1, key: "Confirmed", titleAr: "تم التأكيد", titleEn: "Confirmed", isCompleted: true, isCurrent: false, completedAtUtc: null, completedAtLocal: "2026-12-04T02:50:00" },
      { stepNumber: 2, key: "Preparing", titleAr: "جار التحضير", titleEn: "Preparing", isCompleted: true, isCurrent: false, completedAtUtc: null, completedAtLocal: "2026-12-04T02:55:00" },
      { stepNumber: 3, key: "OnTheWay", titleAr: "في الطريق", titleEn: "On the way", isCompleted: false, isCurrent: true, completedAtUtc: null, completedAtLocal: null },
      { stepNumber: 4, key: "Delivered", titleAr: "تم الاستلام", titleEn: "Delivered", isCompleted: false, isCurrent: false, completedAtUtc: null, completedAtLocal: null },
    ],
    itemsSummaryAr: "طاسة بيض",
    itemsSummaryEn: "Egg pan",
    totalItemsQuantity: 1,
    subTotal: 70,
    deliveryFee: 0,
    couponDiscountAmount: 0,
    loyaltyDiscountAmount: 0,
    discountAmount: 0,
    vatAmount: null,
    total: 70,
    currency: "EGP",
    paymentBanner: {
      paymentId: "pay-1",
      paymentMethod: "InstaPay",
      paymentStatus: "PaymentConfirmed",
      amount: 70,
      currency: "EGP",
      titleAr: "إنستا باي",
      titleEn: "InstaPay",
      subtitleAr: null,
      subtitleEn: null,
      requiresPaymentProofAction: false,
      accountIdentifier: null,
      attemptCount: 0,
      maxAttempts: 0,
      lastRejectionReason: null,
      paymentExpiresAtUtc: null,
    },
    contactPhone: null,
    branchPhone: "034865000",
    restaurantContactPhone: "15178",
    restaurantWhatsAppUrl: null,
    restaurantNameAr: "بابلو",
    restaurantNameEn: "Pablo",
    restaurantLogoUrl: null,
    ...over,
  }) as CustomerOrderTracking;

const order = {
  id: "#ORD-20261204-0005",
  orderId: "order-1",
  status: "preparing" as const,
  apiStatus: "OutForDelivery",
  title: "توصيل",
  date: "",
  description: "",
  total: 70,
  image: "/images/burger.webp",
};

beforeEach(() => {
  Object.assign(ctx, {
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text),
    lang: "ar",
  });
});

describe("OrderTrackingView — everything on the page comes from the tracking payload", () => {
  it("draws the branch and the destination, and nothing for a courier", () => {
    render(<OrderTrackingView order={order} tracking={tracking()} />);
    expect(screen.getByTestId("map")).toHaveTextContent("kitchen,home");
    expect(screen.queryByText(/اتصل بالمندوب/)).not.toBeInTheDocument();
  });

  it("renders the tenant's own steps with their times, not a fixed four-step list", () => {
    render(
      <OrderTrackingView
        order={order}
        tracking={tracking({
          steps: [
            { stepNumber: 1, key: "Placed", titleAr: "اتعمل", titleEn: "Placed", isCompleted: true, isCurrent: false, completedAtUtc: null, completedAtLocal: "2026-12-04T02:50:00" },
            { stepNumber: 2, key: "Ready", titleAr: "جاهز", titleEn: "Ready", isCompleted: false, isCurrent: true, completedAtUtc: null, completedAtLocal: null },
          ],
        })}
      />,
    );
    expect(screen.getByText("اتعمل")).toBeInTheDocument();
    expect(screen.getByText("جاهز")).toBeInTheDocument();
    expect(screen.getByText("٠٢:٥٠")).toBeInTheDocument();
    expect(screen.queryByText("تم التأكيد")).not.toBeInTheDocument();
  });

  it("prints the real line items and the payload totals", () => {
    render(<OrderTrackingView order={order} tracking={tracking()} />);
    expect(screen.getByText("طاسة بيض بالجبنة")).toBeInTheDocument();
    expect(screen.getByText("إنستا باي")).toBeInTheDocument();
    expect(screen.getByText("إجمالي الطلب")).toBeInTheDocument();
    // one item, so the count reads singular
    expect(screen.getByText("صنف واحد")).toBeInTheDocument();
  });

  it("falls back to the details endpoint items only when tracking carries none", () => {
    render(
      <OrderTrackingView
        order={order}
        tracking={tracking({ items: [] })}
        detailItems={[
          {
            orderItemId: "d-1",
            menuItemId: "m-1",
            itemSizeId: null,
            itemName: "كومبو برجر لحم",
            sizeName: null,
            quantity: 2,
            unitPrice: 50,
            lineTotal: 100,
            imageUrl: null,
            subtitleAr: null,
            subtitleEn: null,
          },
        ]}
      />,
    );
    expect(screen.getByText("كومبو برجر لحم")).toBeInTheDocument();
  });
});

describe("the tracking map is a display map", () => {
  it("hands Leaflet a map the customer cannot drag, zoom or move", async () => {
    render(<OrderTrackingView order={order} tracking={tracking()} />);
    // The marker and the route still draw; the gestures are what is switched off
    expect(await screen.findByTestId("map")).toHaveAttribute("data-interactive", "false");
    expect(screen.getByTestId("map")).toHaveTextContent("kitchen");
  });
});
