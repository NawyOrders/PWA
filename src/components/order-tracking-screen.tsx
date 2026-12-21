"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PackageSearch } from "lucide-react";
import { useApp } from "@/components/providers";
import { OrderTrackingView } from "@/components/order-tracking-view";
import { LoadingIndicator } from "@/components/loading-indicator";
import { MobilePageHeader } from "@/components/ui";
import { orderApi } from "@/lib/tenant-orders";
import { orderBackHref, orderBackLabelKey } from "@/lib/order-links";
import type { Order } from "@/lib/data";
import type { CustomerOrderDetails, CustomerOrderTracking } from "@/lib/orders-types";

// Tracking has its own route, and it remembers where the user came from:
// ?from=loyalty goes back to the hub, ?from=details back to that order, and
// anything else back to the orders list.
export function OrderTrackingScreen({ orderId }: { orderId: string }) {
  const { authFetch, orders, ready, t } = useApp();
  const searchParams = useSearchParams();
  const from = searchParams.get("from");
  const [tracking, setTracking] = useState<CustomerOrderTracking | null>(null);
  const [detail, setDetail] = useState<CustomerOrderDetails | null>(null);
  const [failed, setFailed] = useState(false);

  const local = orders.find((order) => order.orderId === orderId || order.id === orderId) ?? null;

  useEffect(() => {
    if (!ready || tracking) return;
    let cancelled = false;
    orderApi
      .tracking(orderId, authFetch)
      .then(async (payload) => {
        if (cancelled) return;
        setTracking(payload);
        // The line items live on the details endpoint when tracking carries none
        if (!payload.items || payload.items.length === 0) {
          const full = await orderApi.details(orderId, authFetch).catch(() => null);
          if (!cancelled) setDetail(full);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, tracking, orderId, authFetch]);

  const backHref = orderBackHref(from, orderId);
  const backLabel = t(orderBackLabelKey(from));

  if (!tracking) {
    if (failed) {
      return (
        <div className="pb-10">
          <MobilePageHeader title="تتبع الطلب" backHref={backHref} />
          <div className="shell px-4 lg:px-0">
            <div className="card mx-auto mt-5 w-full max-w-xl px-6 py-10 text-center">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-soft text-brand">
                <PackageSearch className="size-8" strokeWidth={1.7} />
              </span>
              <h1 className="mt-5 text-xl font-extrabold">{t("مش لاقيين الطلب ده")}</h1>
              <p className="mt-2 text-sm leading-6 text-muted">
                {t("مفيش طلب بالرقم ده، يمكن يكون اتحذف أو الرابط غلط.")}
              </p>
              <Link
                href={backHref}
                className="btn-gradient mt-6 inline-flex h-11 items-center justify-center rounded-full px-7 text-sm font-bold text-white"
              >
                {backLabel}
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="shell flex min-h-[60vh] items-center justify-center py-8">
        <LoadingIndicator className="size-16" />
      </div>
    );
  }

  const order: Order =
    local ?? {
      id: tracking.orderNumber ?? tracking.displayOrderNumber ?? orderId,
      orderId: tracking.orderId,
      status: tracking.isTerminal ? "delivered" : "preparing",
      ...(tracking.status ? { apiStatus: tracking.status } : {}),
      title: "",
      date: "",
      description: "",
      total: tracking.total,
      image: "/images/burger.webp",
    };

  return (
    <OrderTrackingView
      order={order}
      tracking={tracking}
      detailItems={detail?.items ?? null}
      backHref={backHref}
      backLabel={backLabel}
    />
  );
}
