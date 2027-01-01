import { describe, expect, it, vi } from "vitest";
import {
  checkVoucherEligibility,
  loyaltyApi,
  loyaltyErrorKey,
  loyaltyErrorMessage,
  localized,
  safeImageUrl,
  type Redemption,
} from "@/lib/loyalty";
import { TenantApiError } from "@/lib/tenant-menu";

function envelope(data: unknown, status = 200) {
  return new Response(JSON.stringify({ statusCode: status, isSuccess: status < 300, data, errors: null }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
function failure(status: number, errors: Record<string, string>) {
  return new Response(JSON.stringify({ statusCode: status, isSuccess: false, data: null, errors }), { status });
}
function fetcher(response: Response) {
  return vi.fn(async (_path: string, _init?: RequestInit) => response.clone());
}

const NOW = Date.parse("2026-11-29T10:00:00Z");
function voucher(over: Partial<Redemption> = {}): Redemption {
  return {
    id: "r1", rewardId: "w1", titleAr: "قسيمة", titleEn: "Voucher", rewardType: "FixedDiscountVoucher",
    pointsSpent: 100, menuItemId: null, itemSizeId: null, discountValue: 20, maxDiscountAmount: null,
    minOrderSubTotal: null, status: "Available", expiresAtUtc: null, redeemedAtUtc: "2026-11-01T00:00:00Z",
    appliedOrderId: null, appliedDiscountAmount: null, appliedAtUtc: null, consumedAtUtc: null, refundedAtUtc: null, ...over,
  };
}
const base = { cartSubTotal: 200, cartItems: [], fulfilment: "delivery" as const, deliveryFee: 20, couponApplied: false, allowStackingWithCoupons: false, now: NOW };

describe("loyaltyApi requests", () => {
  it("redeem sends the Idempotency-Key, an empty JSON body and encodes the reward id", async () => {
    const f = fetcher(envelope({ redemption: voucher(), remainingPointsBalance: 5 }));
    await loyaltyApi.redeem(f, "a/b?x=1#frag", "key-1");
    const [path, init] = f.mock.calls[0];
    expect(path).toBe("/api/v1/loyalty/rewards/a%2Fb%3Fx%3D1%23frag/redeem");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe("{}");
    expect((init?.headers as Record<string, string>)["Idempotency-Key"]).toBe("key-1");
  });
  it("redeem refuses a missing or oversized idempotency key before any request", () => {
    const f = fetcher(envelope({}));
    expect(() => loyaltyApi.redeem(f, "r", "")).toThrow();
    expect(() => loyaltyApi.redeem(f, "r", "k".repeat(129))).toThrow();
    expect(f).not.toHaveBeenCalled();
  });
  it("rewards: cursor is optional, page size is clamped", async () => {
    const f = fetcher(envelope({ items: [], hasMore: false, nextCursor: null }));
    await loyaltyApi.rewards(f, null, 9999);
    await loyaltyApi.rewards(f, "abc def", 0);
    expect(f.mock.calls[0][0]).toBe("/api/v1/loyalty/rewards?pageSize=50");
    expect(f.mock.calls[1][0]).toBe("/api/v1/loyalty/rewards?pageSize=1&cursor=abc+def");
  });
  it("transactions: defaults to ALL and rejects values outside the wire enums", async () => {
    const f = fetcher(envelope({ items: [] }));
    await loyaltyApi.transactions(f);
    expect(f.mock.calls[0][0]).toBe("/api/v1/loyalty/transactions?pageSize=20&direction=ALL&type=ALL");
    expect(() => loyaltyApi.transactions(f, { direction: "1" as never })).toThrow("loyalty:bad-filter");
    expect(() => loyaltyApi.transactions(f, { type: "credit; DROP" as never })).toThrow("loyalty:bad-filter");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("redemptions: status must be a known enum; null data becomes an empty list", async () => {
    const f = fetcher(envelope(null));
    expect(await loyaltyApi.redemptions(f, "Available")).toEqual([]);
    expect(f.mock.calls[0][0]).toBe("/api/v1/loyalty/redemptions?status=Available");
    expect(() => loyaltyApi.redemptions(f, "Hacked" as never)).toThrow("loyalty:bad-status");
  });
  it("previewCart coerces hostile numbers and never sends negatives", async () => {
    const f = fetcher(envelope({ isLoyaltyEnabled: true }));
    await loyaltyApi.previewCart(f, {
      subTotal: -5,
      productDiscountAmount: Number.NaN,
      offerDiscountAmount: -2,
      loyaltyDiscountAmount: Number.POSITIVE_INFINITY,
      hasCouponApplied: "yes" as never,
    });
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({
      subTotal: 0,
      productDiscountAmount: 0,
      offerDiscountAmount: 0,
      loyaltyDiscountAmount: 0,
      hasCouponApplied: false,
    });
  });
  it("never sets its own Authorization header: the signed fetch owns the bearer token", async () => {
    const f = fetcher(envelope({}));
    await loyaltyApi.dashboard(f);
    const headers = (f.mock.calls[0][1]?.headers ?? {}) as Record<string, string>;
    expect(Object.keys(headers).map((k) => k.toLowerCase())).not.toContain("authorization");
  });
  it("turns a failed envelope into a TenantApiError carrying the loyalty key", async () => {
    const f = fetcher(failure(422, { "Loyalty.InsufficientPoints": "x" }));
    const error = await loyaltyApi.redeem(f, "r", "k").catch((e) => e);
    expect(error).toBeInstanceOf(TenantApiError);
    expect(loyaltyErrorKey(error)).toBe("Loyalty.InsufficientPoints");
    expect(loyaltyErrorMessage(error)).toBe("رصيد نقاطك مش كفاية للمكافأة دي");
  });
});

describe("loyaltyErrorMessage", () => {
  it("never shows raw server text and falls back for unknown or non-API errors", () => {
    expect(loyaltyErrorMessage(new TenantApiError(500, { "Loyalty.Weird": "<script>x</script>" }))).toBe("حصلت مشكلة في النقاط، جرّب تاني");
    expect(loyaltyErrorMessage(new Error("boom"))).toBe("حصلت مشكلة في النقاط، جرّب تاني");
    expect(loyaltyErrorKey(null)).toBeNull();
  });
  it("maps idempotency in-progress", () => {
    expect(loyaltyErrorMessage(new TenantApiError(409, { "Idempotency.InProgress": "" }))).toContain("لسه بيتنفذ");
  });
});

describe("checkVoucherEligibility (guide §4.4)", () => {
  it("accepts a plain available voucher", () => {
    expect(checkVoucherEligibility({ ...base, voucher: voucher() })).toEqual({ ok: true });
  });
  it.each(["AppliedToOrder", "Consumed", "Refunded"] as const)("rejects status %s", (status) => {
    const r = checkVoucherEligibility({ ...base, voucher: voucher({ status }) });
    expect(r).toMatchObject({ ok: false, code: "Loyalty.RedemptionNotAvailable" });
  });
  it("rejects expired, exactly-now and unparseable expiry; accepts a future one", () => {
    const code = (expiresAtUtc: string) => checkVoucherEligibility({ ...base, voucher: voucher({ expiresAtUtc }) });
    expect(code("2026-11-29T09:59:59Z")).toMatchObject({ ok: false, code: "Loyalty.RedemptionExpired" });
    expect(code("2026-11-29T10:00:00Z")).toMatchObject({ ok: false, code: "Loyalty.RedemptionExpired" });
    expect(code("not-a-date")).toMatchObject({ ok: false, code: "Loyalty.RedemptionExpired" });
    expect(code("2026-11-29T10:00:01Z")).toEqual({ ok: true });
  });
  it("blocks coupon stacking unless the program allows it", () => {
    expect(checkVoucherEligibility({ ...base, voucher: voucher(), couponApplied: true })).toMatchObject({ code: "Loyalty.CouponStackingNotAllowed" });
    expect(checkVoucherEligibility({ ...base, voucher: voucher(), couponApplied: true, allowStackingWithCoupons: true })).toEqual({ ok: true });
  });
  it("enforces the minimum subtotal inclusively", () => {
    const v = voucher({ minOrderSubTotal: 200 });
    expect(checkVoucherEligibility({ ...base, voucher: v, cartSubTotal: 199.99 })).toMatchObject({ code: "Loyalty.RewardMinOrderNotMet" });
    expect(checkVoucherEligibility({ ...base, voucher: v, cartSubTotal: 200 })).toEqual({ ok: true });
  });
  it("free item must be in the cart, matching the size when the voucher names one", () => {
    const v = voucher({ rewardType: "FreeMenuItem", menuItemId: "m1", itemSizeId: "s2" });
    expect(checkVoucherEligibility({ ...base, voucher: v })).toMatchObject({ code: "Loyalty.RewardTargetItemNotInOrder" });
    expect(checkVoucherEligibility({ ...base, voucher: v, cartItems: [{ menuItemId: "m1", itemSizeId: "s1" }] })).toMatchObject({ ok: false });
    expect(checkVoucherEligibility({ ...base, voucher: v, cartItems: [{ menuItemId: "m1", itemSizeId: "s2" }] })).toEqual({ ok: true });
    const anySize = voucher({ rewardType: "FreeMenuItem", menuItemId: "m1", itemSizeId: null });
    expect(checkVoucherEligibility({ ...base, voucher: anySize, cartItems: [{ menuItemId: "m1", itemSizeId: "s9" }] })).toEqual({ ok: true });
  });
  it("free delivery needs a delivery order with a positive fee", () => {
    const v = voucher({ rewardType: "FreeDeliveryVoucher" });
    expect(checkVoucherEligibility({ ...base, voucher: v })).toEqual({ ok: true });
    expect(checkVoucherEligibility({ ...base, voucher: v, fulfilment: "pickup" })).toMatchObject({ code: "Loyalty.FreeDeliveryRequiresDeliveryOrder" });
    expect(checkVoucherEligibility({ ...base, voucher: v, deliveryFee: 0 })).toMatchObject({ ok: false });
    expect(checkVoucherEligibility({ ...base, voucher: v, deliveryFee: null })).toMatchObject({ ok: false });
  });
});

describe("render-safety helpers", () => {
  it("only https images are allowed", () => {
    expect(safeImageUrl("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
    for (const bad of ["http://x/a.png", "javascript:alert(1)", "data:image/png;base64,AA", "//x/a.png", "", null, undefined, "not a url"]) {
      expect(safeImageUrl(bad as string | null | undefined)).toBeNull();
    }
  });
  it("localized falls back to the other language", () => {
    expect(localized("en", "عربي", null)).toBe("عربي");
    expect(localized("ar", null, "Eng")).toBe("Eng");
    expect(localized("en", null, null)).toBe("");
  });
});
