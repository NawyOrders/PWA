"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PackageSearch } from "lucide-react";
import { useApp } from "@/components/providers";
import { OrderTrackingView } from "@/components/order-tracking-view";
import { LoadingIndicator } from "@/components/loading-indicator";
import { MobilePageHeader } from "@/components/ui";
import { orderApi } from "@/lib/tenant-orders";
import { orderBackHref, orderBackLabelKey } from "@/lib/order-links";
import { canonicalOrderRef } from "@/lib/order-ref";
import { subscribeOrderUpdates, type OrderUpdateEvent } from "@/lib/order-events";
import type { Order } from "@/lib/data";
import type { CustomerOrderDetails, CustomerOrderTracking } from "@/lib/orders-types";

// The hub can send a status change and a payment change for the same order in
// the same breath: one refetch answers both
const COALESCE_MS = 250;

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

  // One read of the tracking payload, and the line items only when tracking has none
  const running = useRef(false);
  const again = useRef(false);
  const load = useCallback(
    async (initial: boolean) => {
      running.current = true;
      try {
        const payload = await orderApi.tracking(orderId, authFetch);
        setTracking(payload);
        if (!payload.items || payload.items.length === 0) {
          const full = await orderApi.details(orderId, authFetch).catch(() => null);
          setDetail(full);
        }
        setFailed(false);
      } catch {
        // A refresh that fails leaves what the screen already shows in place
        if (initial) setFailed(true);
      } finally {
        running.current = false;
        if (again.current) {
          again.current = false;
          void load(false);
        }
      }
    },
    [authFetch, orderId],
  );

  useEffect(() => {
    if (!ready || tracking) return;
    void load(true);
  }, [ready, tracking, load]);

  // Every reference this screen knows the order by: the route id, what the list
  // holds, and what tracking itself reported. The event may name any of them.
  const refs = useMemo(() => {
    const set = new Set<string>();
    const add = (value: string | null | undefined) => {
      const ref = canonicalOrderRef(value);
      if (ref) set.add(ref);
    };
    add(orderId);
    add(local?.id);
    add(local?.orderId);
    add(tracking?.orderId);
    add(tracking?.orderNumber);
    add(tracking?.displayOrderNumber);
    return set;
  }, [orderId, local?.id, local?.orderId, tracking?.orderId, tracking?.orderNumber, tracking?.displayOrderNumber]);

  const belongsToThisOrder = useCallback(
    (event: OrderUpdateEvent) =>
      refs.has(canonicalOrderRef(event.orderId)) ||
      (event.orderNumber ? refs.has(canonicalOrderRef(event.orderNumber)) : false),
    [refs],
  );

  // A pushed update for the order on screen re-reads it. Nothing polls: when the
  // hub is quiet or down the page simply keeps what it has.
  const finished = tracking?.isTerminal === true;
  useEffect(() => {
    if (!ready || finished) return;
    let pending: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeOrderUpdates((event) => {
      if (!belongsToThisOrder(event)) return;
      // A burst for the same order lands as one refetch
      if (pending) return;
      pending = setTimeout(() => {
        pending = null;
        if (running.current) {
          again.current = true;
          return;
        }
        void load(false);
      }, COALESCE_MS);
    });
    return () => {
      unsubscribe();
      if (pending) clearTimeout(pending);
    };
  }, [ready, finished, belongsToThisOrder, load]);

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
