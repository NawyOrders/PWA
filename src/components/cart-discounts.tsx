"use client";

import { useEffect, useMemo, useState } from "react";
import { Gift, Tag, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { formatPrice } from "@/lib/data";
import { loyaltyApi, localized, type Redemption } from "@/lib/loyalty";

// What a voucher takes off, in the customer's words
function voucherValue(
  voucher: Redemption,
  t: (text: string, vars?: Record<string, string | number>) => string,
  lang: "ar" | "en",
): string {
  if (voucher.rewardType === "FreeDeliveryVoucher") return t("توصيل مجاني");
  if (voucher.rewardType === "PercentageDiscountVoucher") {
    const percent = voucher.discountValue ?? 0;
    return voucher.maxDiscountAmount
      ? `${percent}% (${t("بحد أقصى {amount} جنيه", { amount: formatPrice(voucher.maxDiscountAmount) })})`
      : `${percent}%`;
  }
  if (voucher.rewardType === "FreeMenuItem") return localized(lang, voucher.titleAr, voucher.titleEn);
  return `${formatPrice(voucher.discountValue ?? 0)} ${t("جنيه")}`;
}

// The cart's discount rows: promo code, the loyalty voucher, and what is applied
export function CartDiscounts() {
  const {
    t,
    lang,
    coupon,
    applyCoupon,
    clearCoupon,
    subtotal,
    loyaltyEnabled,
    loggedIn,
    authFetch,
    rewardRedemptionId,
    setRewardRedemptionId,
    checkoutTotals,
  } = useApp();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [vouchers, setVouchers] = useState<Redemption[]>([]);

  const active = loyaltyEnabled && loggedIn;

  useEffect(() => {
    if (!active) {
      setVouchers([]);
      return;
    }
    let stale = false;
    loyaltyApi
      .redemptions(authFetch, "Available")
      .then((list) => {
        if (!stale) setVouchers(list);
      })
      .catch(() => {
        if (!stale) setVouchers([]);
      });
    return () => {
      stale = true;
    };
  }, [active, authFetch]);

  // The cheapest voucher the cart can actually use right now
  const usable = useMemo(
    () =>
      vouchers.filter(
        (voucher) => !voucher.minOrderSubTotal || subtotal >= voucher.minOrderSubTotal,
      ),
    [vouchers, subtotal],
  );
  const selected = vouchers.find((voucher) => voucher.id === rewardRedemptionId) ?? null;
  const suggested = selected ?? usable[0] ?? null;

  const applyCode = async () => {
    if (checking) return;
    setChecking(true);
    const result = await applyCoupon(code);
    setChecking(false);
    if (result.ok) {
      setCode("");
      setError("");
    } else {
      setError(result.message);
    }
  };

  return (
    <section className="space-y-3" aria-label={t("كود الخصم والقسائم")}>
      {/* Promo code */}
      <div className="card p-3 lg:p-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Tag className="absolute end-3 top-1/2 size-4 -translate-y-1/2 text-brand" />
            <input
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") applyCode();
              }}
              placeholder={t("عندك كود خصم؟")}
              aria-label={t("كود الخصم")}
              className="h-11 w-full rounded-xl border border-line bg-cream-50 pe-9 ps-3 text-xs outline-none transition focus:border-brand/50"
            />
          </div>
          <button
            type="button"
            onClick={applyCode}
            disabled={checking || !code.trim()}
            className="h-11 rounded-xl bg-brand-soft px-5 text-xs font-extrabold text-brand transition hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {checking ? t("جارٍ التحقق") : t("تطبيق")}
          </button>
        </div>
        {error ? <p role="alert" className="mt-2 text-[11px] font-semibold text-brand">{t(error)}</p> : null}
      </div>

      {/* Loyalty voucher: exchange points for a discount */}
      {suggested ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-gold/15 px-4 py-3">
          <p className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-ink">
            <Gift className="size-4 shrink-0 text-gold" />
            <span className="truncate">
              {selected
                ? localized(lang, selected.titleAr, selected.titleEn)
                : t("استبدل {points} نقطة لخصم ({amount})", {
                    points: suggested.pointsSpent,
                    amount: voucherValue(suggested, t, lang),
                  })}
            </span>
          </p>
          {selected ? (
            <button
              type="button"
              onClick={() => setRewardRedemptionId(null)}
              className="shrink-0 rounded-xl bg-white px-4 py-2 text-[11px] font-extrabold text-ink transition hover:bg-cream-100"
            >
              {t("إزالة")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setRewardRedemptionId(suggested.id)}
              className="shrink-0 rounded-xl bg-gold px-4 py-2 text-[11px] font-extrabold text-cocoa transition hover:opacity-90"
            >
              {t("استخدام")}
            </button>
          )}
        </div>
      ) : null}

      {/* What is applied right now */}
      {coupon ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3">
          <p className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-brand">
            <Tag className="size-4 shrink-0" />
            <span className="truncate">
              {t("الكود {code} مطبق", { code: coupon })}
              {checkoutTotals.couponDiscountAmount > 0
                ? ` (${formatPrice(checkoutTotals.couponDiscountAmount)} ${t("جنيه")})`
                : ""}
            </span>
          </p>
          <button
            type="button"
            onClick={() => clearCoupon()}
            aria-label={t("إزالة الكود")}
            className="shrink-0 rounded-xl bg-brand px-3 py-2 text-white transition hover:bg-brand-dark"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
