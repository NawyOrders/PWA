"use client";

import { useCallback } from "react";
import { useApp } from "@/components/providers";
import { orderApi } from "@/lib/tenant-orders";
import type { Order } from "@/lib/data";
import type { TrackingItem } from "@/lib/orders-types";

// Reorder is an action, not a page: it puts the order's own items back in the
// cart with their quantities, through the same add path a normal tap uses.
export function useReorder() {
  const { addItem, authFetch, productById, t, toast } = useApp();

  return useCallback(
    async (order: Pick<Order, "id" | "orderId">) => {
      const orderId = order.orderId ?? order.id;
      let items: TrackingItem[] = await orderApi
        .tracking(orderId, authFetch)
        .then((tracking) => tracking.items ?? [])
        .catch(() => []);
      if (items.length === 0) {
        items = await orderApi
          .details(orderId, authFetch)
          .then((detail) => detail.items ?? [])
          .catch(() => []);
      }
      if (items.length === 0) {
        toast(t("مفيش أصناف محفوظة للطلب ده"), "info");
        return;
      }

      const gone: string[] = [];
      let added = 0;
      for (const item of items) {
        const product = productById(item.menuItemId);
        // A dish that left the menu cannot go back in the cart; name it instead of dropping it quietly
        if (!product || product.isAvailable === false) {
          gone.push(item.itemName ?? "");
          continue;
        }
        // Today's menu price, not the price on the old receipt
        addItem(
          item.menuItemId,
          { qty: item.quantity, price: product.price, size: item.sizeName ?? undefined },
          product,
        );
        added += 1;
      }

      if (added === 0) {
        toast(t("الأصناف دي مش متاحة في المنيو دلوقتي"), "info");
        return;
      }
      if (gone.length > 0) {
        toast(t("اتضاف للسلة، بس {items} مش متاحين دلوقتي", { items: gone.join("، ") }), "info");
      }
    },
    [addItem, authFetch, productById, t, toast],
  );
}
