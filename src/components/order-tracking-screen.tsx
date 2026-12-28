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
import { isTerminalOrderStatus, normalizeOrderStatus, type OrderStatus } from "@/lib/orders-types";
import type { Order } from "@/lib/data";
import type { CustomerOrderDetails, CustomerOrderTracking, TrackingStep } from "@/lib/orders-types";

// The hub can send a status change and a payment change for the same order in
// the same breath: one refetch answers both
const COALESCE_MS = 250;

// The tenant names its own steps, so a status is matched to a step by the words
// the two vocabularies share; when none of them match, the first unfinished
// step is the one this status reached.
const STATUS_STEP_WORDS: Record<OrderStatus, readonly string[]> = {
  New: ["new", "placed", "received", "confirmed", "accepted"],
  Accepted: ["accepted", "confirmed", "approved", "placed"],
  Preparing: ["preparing", "preparation", "prep", "inprogress", "kitchen"],
  Ready: ["ready", "prepared", "readyforpickup"],
  OutForDelivery: ["ontheway", "outfordelivery", "delivering", "delivery", "shipping", "pickedup"],
  Completed: ["delivered", "completed", "done", "closed"],
  Closed: ["delivered", "completed", "done", "closed"],
  CancelledByRestaurant: [],
  Rejected: [],
};

function stepWords(step: TrackingStep): string {
  return `${step.key ?? ""}${step.titleEn ?? ""}`.toLowerCase().replace(/[^a-z]/g, "");
}

/**
 * Where the bar should sit for a status the hub just pushed. The server's own
 * steps replace this the moment the refetch answers; until then the customer
 * sees the bar move with the status rather than after a round trip.
 */
export function stepsForStatus(steps: TrackingStep[], status: OrderStatus): TrackingStep[] {
  if (!steps.length) return steps;
  const words = STATUS_STEP_WORDS[status] ?? [];
  let target = -1;
  if (words.length) {
    target = steps.findIndex((step) => {
      const name = stepWords(step);
      return name !== "" && words.some((word) => name.includes(word));
    });
  }
  if (target < 0) target = steps.findIndex((step) => !step.isCompleted);
  if (target < 0) return steps;
  return steps.map((step, index) => ({
    ...step,
    isCompleted: index <= target,
    isCurrent: index === target + 1,
  }));
}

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
  // Only the server can end the watch: an optimistic terminal status still has
  // to be reconciled by the payload it schedules
  const [serverTerminal, setServerTerminal] = useState(false);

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
        setServerTerminal(payload.isTerminal === true || isTerminalOrderStatus(payload.status));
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

  // A status-bearing event moves the bar and the badge at once
  const applyStatus = useCallback((raw: string | null) => {
    const status = normalizeOrderStatus(raw);
    if (!status) return;
    setTracking((current) =>
      current
        ? {
            ...current,
            status,
            isTerminal: current.isTerminal || isTerminalOrderStatus(status),
            steps: stepsForStatus(current.steps ?? [], status),
          }
        : current,
    );
  }, []);

  const belongsToThisOrder = useCallback(
    (event: OrderUpdateEvent) =>
      refs.has(canonicalOrderRef(event.orderId)) ||
      (event.orderNumber ? refs.has(canonicalOrderRef(event.orderNumber)) : false),
    [refs],
  );

  // The pending refetch belongs to the screen, not to one subscription: a
  // re-subscribe (a new reference for the order, a new matcher) must not throw
  // away an update that already arrived
  const pendingRefresh = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverTerminalRef = useRef(false);
  serverTerminalRef.current = serverTerminal;

  useEffect(() => {
    return () => {
      if (pendingRefresh.current) clearTimeout(pendingRefresh.current);
      pendingRefresh.current = null;
    };
  }, []);

  // A pushed update for the order on screen re-reads it. Nothing polls: when the
  // hub is quiet or down the page simply keeps what it has.
  useEffect(() => {
    if (!ready || serverTerminal) return;
    return subscribeOrderUpdates((event) => {
      if (!belongsToThisOrder(event)) return;
      // The stepper moves now; the payload that follows corrects it
      applyStatus(event.status);
      // A burst for the same order lands as one refetch
      if (pendingRefresh.current) return;
      pendingRefresh.current = setTimeout(() => {
        pendingRefresh.current = null;
        // The server has already ended this order: nothing left to reconcile
        if (serverTerminalRef.current) return;
        if (running.current) {
          again.current = true;
          return;
        }
        void load(false);
      }, COALESCE_MS);
    });
  }, [ready, serverTerminal, belongsToThisOrder, applyStatus, load]);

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
