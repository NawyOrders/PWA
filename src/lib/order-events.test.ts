import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  emitOrderUpdate,
  orderReferenceOf,
  parseOrderUpdate,
  resetOrderUpdates,
  subscribeOrderUpdates,
} from "@/lib/order-events";

beforeEach(() => resetOrderUpdates());

describe("order updates from the hub", () => {
  it("reads the payload the guide names", () => {
    const event = parseOrderUpdate({
      eventId: "evt-1",
      orderId: "ord-1",
      orderNumber: "#ORD-1",
      status: "Preparing",
      paymentStatus: "ProofRejected",
      requiresPaymentProofAction: true,
      rejectionReason: "الصورة مش واضحة",
    });
    expect(event).toMatchObject({
      eventId: "evt-1",
      orderId: "ord-1",
      status: "Preparing",
      paymentStatus: "ProofRejected",
      requiresPaymentProofAction: true,
      rejectionReason: "الصورة مش واضحة",
    });
  });

  it("tolerates PascalCase and a missing eventId without dropping the update", () => {
    const event = parseOrderUpdate({ OrderId: "ord-2", Status: "Completed", OrderNumber: "#ORD-2" });
    expect(event?.orderId).toBe("ord-2");
    expect(event?.status).toBe("Completed");
    expect(event?.eventId).toBeTruthy();
  });

  it("refuses a payload with no order to apply it to", () => {
    expect(parseOrderUpdate({ status: "Preparing" })).toBeNull();
    expect(parseOrderUpdate(null)).toBeNull();
  });

  it("hands each event to a listener once, however often the hub replays it", () => {
    const listener = vi.fn();
    subscribeOrderUpdates(listener);
    const event = parseOrderUpdate({ eventId: "evt-9", orderId: "ord-9", status: "Ready" })!;

    expect(emitOrderUpdate(event)).toBe(true);
    expect(emitOrderUpdate(event)).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("stops delivering after the screen unsubscribes", () => {
    const listener = vi.fn();
    const off = subscribeOrderUpdates(listener);
    off();
    emitOrderUpdate(parseOrderUpdate({ eventId: "evt-10", orderId: "ord-10" })!);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("the order a notification is about", () => {
  it("takes the reference id when the reference names an order", () => {
    expect(orderReferenceOf({ referenceType: "Order", referenceId: "ord-1" })).toBe("ord-1");
    expect(orderReferenceOf({ referenceType: "order", referenceId: "#ORD-2" })).toBe("#ORD-2");
  });

  it("reads the deep link when the reference is about something else", () => {
    expect(orderReferenceOf({ referenceType: "Payment", referenceId: "pay-1", actionUrl: "/orders/ord-3/upload-proof" })).toBe("ord-3");
    expect(orderReferenceOf({ actionUrl: "/orders/%23ORD-4/tracking?from=details" })).toBe("#ORD-4");
  });

  it("returns nothing for a notification that does not point at an order", () => {
    expect(orderReferenceOf({ referenceType: "Promo", referenceId: "promo-1", actionUrl: "/offers" })).toBeNull();
    expect(orderReferenceOf({})).toBeNull();
  });
});
