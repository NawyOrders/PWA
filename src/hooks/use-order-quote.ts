"use client";

import { useEffect, useRef, useState } from "react";
import type { AuthFetch } from "@/lib/session";
import { orderApi } from "@/lib/tenant-orders";
import type { PreviewOrderRequest, PreviewOrderResponse } from "@/lib/orders-types";

// The cart's quote comes from POST /api/v1/orders/preview, never from arithmetic
// in the browser. Quantity steppers stay optimistic: the payload is debounced,
// superseded requests are aborted, and the last good quote stays on screen while
// the next one is in flight (no layout shift, no flicker to a fake total).

/** Long enough to collapse a burst of + / - taps into one request. */
export const QUOTE_DEBOUNCE_MS = 280;

export type OrderQuoteState = {
  quote: PreviewOrderResponse | null;
  loading: boolean;
  /** The last refusal, cleared as soon as a quote succeeds. */
  error: unknown;
};

export function useOrderQuote(options: {
  enabled: boolean;
  request: PreviewOrderRequest | null;
  authFetch: AuthFetch;
  debounceMs?: number;
  /** Called once per refused quote, after the state update. */
  onRefused?: (error: unknown) => void;
}): OrderQuoteState {
  const { enabled, request, authFetch, debounceMs = QUOTE_DEBOUNCE_MS } = options;
  // The callback changes identity every render; the effect must not re-fire for it
  const refused = useRef(options.onRefused);
  refused.current = options.onRefused;

  // Every input the quote depends on, in a form useEffect can compare
  const signature = enabled && request ? JSON.stringify(request) : "";
  const [state, setState] = useState<OrderQuoteState>({
    quote: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!signature) {
      setState({ quote: null, loading: false, error: null });
      return;
    }
    const body = JSON.parse(signature) as PreviewOrderRequest;
    const controller = new AbortController();
    let settled = false;
    setState((current) => ({ ...current, loading: true, error: null }));
    const timer = setTimeout(() => {
      orderApi
        .previewQuote(body, authFetch, controller.signal)
        .then((quote) => {
          if (controller.signal.aborted) return;
          settled = true;
          setState({ quote, loading: false, error: null });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          settled = true;
          // The last good quote stays on screen until the cart resolves the
          // refusal (dropping a coupon or voucher re-runs this hook); showing
          // nothing would flash a zero total at the customer instead.
          setState((current) => ({ quote: current.quote, loading: false, error }));
          refused.current?.(error);
        });
    }, debounceMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
      // An aborted request leaves the loading flag set; the next effect run
      // owns the state from here.
      if (!settled) setState((current) => ({ ...current, loading: false }));
    };
  }, [signature, authFetch, debounceMs]);

  return state;
}
