import type { OrderStatus } from "@/lib/orders-types";

// One status vocabulary for the whole app: the list and the details page both
// read the tenant's own status value through this map, so an order can never
// read two ways on two screens.
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  New: "طلب جديد",
  Accepted: "تم القبول",
  Rejected: "مرفوض",
  Preparing: "قيد التجهيز",
  Ready: "جاهز للاستلام",
  OutForDelivery: "في الطريق إليك",
  Completed: "تم التوصيل",
  CancelledByRestaurant: "ملغي من المطعم",
  Closed: "مغلق",
};

export const ORDER_STATUS_TONE: Partial<Record<OrderStatus, string>> = {
  Completed: "bg-success-soft text-success",
  CancelledByRestaurant: "bg-pink-soft text-brand",
  Rejected: "bg-pink-soft text-brand",
};

export const ORDER_STATUS_TONE_DEFAULT = "bg-cream-100 text-ink";

export function orderStatusLabel(status: OrderStatus | null | undefined): string | null {
  return status ? ORDER_STATUS_LABEL[status] ?? status : null;
}

export function orderStatusTone(status: OrderStatus | null | undefined): string {
  return (status ? ORDER_STATUS_TONE[status] : undefined) ?? ORDER_STATUS_TONE_DEFAULT;
}
