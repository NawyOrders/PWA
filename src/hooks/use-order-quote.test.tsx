import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QUOTE_DEBOUNCE_MS, useOrderQuote } from "@/hooks/use-order-quote";
import { TenantApiError } from "@/lib/tenant-menu";
import type { PreviewOrderRequest } from "@/lib/orders-types";

const preview = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tenant-orders", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/tenant-orders")>();
  return { ...actual, orderApi: { ...actual.orderApi, previewQuote: preview } };
});

function request(quantity: number): PreviewOrderRequest {
  return {
    fulfilmentType: "Delivery",
    branchId: null,
    latitude: 29.96,
    longitude: 31.27,
    items: [{ menuItemId: "m1", itemSizeId: null, quantity, addOnIds: [] }],
    couponCode: null,
    rewardRedemptionId: null,
  };
}

const authFetch = (async () => new Response("{}")) as never;

function quote(payableAmount: number) {
  return { payableAmount, total: payableAmount, couponDiscountAmount: 0 };
}

// A real debounce short enough for a test but long enough to collapse a burst
const SHORT = 40;

afterEach(() => {
  preview.mockReset();
});

describe("useOrderQuote", () => {
  it("exports a debounce long enough to collapse a burst of stepper taps", () => {
    expect(QUOTE_DEBOUNCE_MS).toBe(280);
  });

  it("asks the server once for a burst of edits, with the last quantity", async () => {
    preview.mockResolvedValue(quote(300));
    const { rerender } = renderHook(
      ({ quantity }) =>
        useOrderQuote({ enabled: true, request: request(quantity), authFetch, debounceMs: SHORT }),
      { initialProps: { quantity: 1 } },
    );

    rerender({ quantity: 2 });
    rerender({ quantity: 3 });
    expect(preview).not.toHaveBeenCalled();

    await waitFor(() => expect(preview).toHaveBeenCalledTimes(1));
    expect(preview.mock.calls[0][0]).toMatchObject({
      items: [{ menuItemId: "m1", quantity: 3 }],
    });
  });

  it("keeps the last quote on screen while the next one is in flight", async () => {
    preview.mockResolvedValueOnce(quote(300));
    const { result, rerender } = renderHook(
      ({ quantity }) =>
        useOrderQuote({ enabled: true, request: request(quantity), authFetch, debounceMs: SHORT }),
      { initialProps: { quantity: 1 } },
    );
    await waitFor(() => expect(result.current.quote?.payableAmount).toBe(300));

    let release: (value: unknown) => void = () => undefined;
    preview.mockImplementationOnce(
      () => new Promise((resolve) => { release = () => resolve(quote(250)); }),
    );
    rerender({ quantity: 2 });
    // Loading, but the customer still sees the previous total: no collapse
    await waitFor(() => expect(preview).toHaveBeenCalledTimes(2));
    expect(result.current.loading).toBe(true);
    expect(result.current.quote?.payableAmount).toBe(300);

    release(null);
    await waitFor(() => expect(result.current.quote?.payableAmount).toBe(250));
    expect(result.current.loading).toBe(false);
  });

  it("aborts the superseded request instead of letting it land later", async () => {
    const signals: AbortSignal[] = [];
    preview.mockImplementation((_body: unknown, _auth: unknown, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise((resolve) => {
        setTimeout(() => resolve(quote(signals.length)), 60_000);
      });
    });
    const { rerender } = renderHook(
      ({ quantity }) =>
        useOrderQuote({ enabled: true, request: request(quantity), authFetch, debounceMs: SHORT }),
      { initialProps: { quantity: 1 } },
    );

    await waitFor(() => expect(signals.length).toBe(1));
    rerender({ quantity: 2 });
    await waitFor(() => expect(signals.length).toBe(2));

    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
  });

  it("reports a refusal so the cart can drop the discount the server refused", async () => {
    const refused = new TenantApiError(422, { "Coupon.MinSubTotalNotMet": "below" });
    preview.mockRejectedValue(refused);
    const onRefused = vi.fn();
    const { result } = renderHook(() =>
      useOrderQuote({
        enabled: true,
        request: request(1),
        authFetch,
        debounceMs: SHORT,
        onRefused,
      }),
    );
    await waitFor(() => expect(result.current.error).toBe(refused));
    expect(onRefused).toHaveBeenCalledWith(refused);
    expect(result.current.loading).toBe(false);
  });

  it("does not call the API when it is disabled (signed out, empty cart, no address)", async () => {
    const { result } = renderHook(() =>
      useOrderQuote({ enabled: false, request: request(1), authFetch, debounceMs: SHORT }),
    );
    await new Promise((resolve) => setTimeout(resolve, SHORT * 2));
    expect(preview).not.toHaveBeenCalled();
    expect(result.current).toEqual({ quote: null, loading: false, error: null });
  });
});
