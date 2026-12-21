import type { Order } from "@/lib/data";

/** The id the order endpoints expect: the API id when we have it. */
export function orderPathId(order: Pick<Order, "id" | "orderId">): string {
  return encodeURIComponent(order.orderId ?? order.id);
}

export type OrderOrigin = "orders" | "loyalty" | "details";

export function orderDetailsHref(order: Pick<Order, "id" | "orderId">): string {
  return `/orders/${orderPathId(order)}`;
}

/** Tracking lives on its own route, and it remembers where the user came from. */
export function orderTrackingHref(
  order: Pick<Order, "id" | "orderId">,
  from: OrderOrigin = "orders",
): string {
  return `/orders/${orderPathId(order)}/tracking?from=${from}`;
}

export function orderBackHref(from: string | null, orderId?: string): string {
  if (from === "loyalty") return "/loyalty";
  if (from === "details" && orderId) return `/orders/${encodeURIComponent(orderId)}`;
  return "/orders";
}

export function orderBackLabelKey(from: string | null): string {
  if (from === "loyalty") return "العودة لنقاطي";
  if (from === "details") return "العودة للتفاصيل";
  return "العودة لطلباتي";
}
