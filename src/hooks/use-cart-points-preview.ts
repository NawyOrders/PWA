"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/providers";
import { loyaltyApi, type CartPointsPreview } from "@/lib/loyalty";

// POST /api/v1/loyalty/preview-cart-points for the basket on screen.
// The estimate is debounced: typing in the cart must not fire a request per tap,
// and a page that stopped matching the response is never allowed to land.
export function useCartPointsPreview(): CartPointsPreview | null {
  const { authFetch, loyaltyEnabled, loggedIn, subtotal, coupon, couponDiscount } = useApp();
  const [preview, setPreview] = useState<CartPointsPreview | null>(null);
  const active = loyaltyEnabled && loggedIn && subtotal > 0;

  useEffect(() => {
    if (!active) {
      setPreview(null);
      return;
    }
    let stale = false;
    const timer = setTimeout(() => {
      loyaltyApi
        .previewCart(authFetch, {
          subTotal: subtotal,
          productDiscountAmount: coupon ? couponDiscount : 0,
          hasCouponApplied: Boolean(coupon),
        })
        .then((data) => {
          if (!stale) setPreview(data);
        })
        .catch(() => {
          if (!stale) setPreview(null);
        });
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [active, authFetch, subtotal, coupon, couponDiscount]);

  return preview;
}
