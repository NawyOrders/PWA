"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Gift, Tag, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { formatPrice } from "@/lib/data";
import {
  loyaltyApi,
  localized,
  type LoyaltyDashboard,
  type RedeemResult,
  type Redemption,
  type RewardCard,
} from "@/lib/loyalty";
import { idempotencyKey } from "@/lib/tenant-orders";

type Translate = (text: string, vars?: Record<string, string | number>) => string;

// What a discount is worth, in the customer's words
function discountValueLabel(
  source: { rewardType: string; discountValue: number | null; maxDiscountAmount: number | null },
  t: Translate,
  lang: "ar" | "en",
  titleAr: string | null,
  titleEn: string | null,
): string {
  if (source.rewardType === "FreeDeliveryVoucher") return t("توصيل مجاني");
  if (source.rewardType === "PercentageDiscountVoucher") {
    const percent = source.discountValue ?? 0;
    return source.maxDiscountAmount
      ? `${percent}% (${t("بحد أقصى {amount} جنيه", { amount: formatPrice(source.maxDiscountAmount) })})`
      : `${percent}%`;
  }
  if (source.rewardType === "FreeMenuItem") return localized(lang, titleAr, titleEn);
  return `${formatPrice(source.discountValue ?? 0)} ${t("جنيه")}`;
}

// The reward the cart would exchange points for: the most valuable one the
// customer can afford right now and that fits this cart
function bestRewardFor(
  dashboard: LoyaltyDashboard | null,
  options: { balance: number; subtotal: number; couponApplied: boolean; stackingAllowed: boolean },
): RewardCard | null {
  if (!dashboard) return null;
  if (options.couponApplied && !options.stackingAllowed) return null;
  const affordable = (dashboard.rewards ?? []).filter(
    (reward) =>
      reward.rewardType !== "FreeMenuItem" &&
      reward.pointsCost <= options.balance &&
      !reward.isCustomerLimitReached &&
      (!reward.minOrderSubTotal || options.subtotal >= reward.minOrderSubTotal),
  );
  if (affordable.length === 0) return null;
  // Best value first: the biggest discount, then the fewest points
  return [...affordable].sort((a, b) => {
    const value = (b.discountValue ?? 0) - (a.discountValue ?? 0);
    return value !== 0 ? value : a.pointsCost - b.pointsCost;
  })[0];
}

// The cart's discount rows: promo code, points redemption, claimed vouchers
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
  const [dashboard, setDashboard] = useState<LoyaltyDashboard | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState("");

  const active = loyaltyEnabled && loggedIn;

  // The program's own numbers: balance, minimum, conversion, stacking rule
  useEffect(() => {
    if (!active) {
      setVouchers([]);
      setDashboard(null);
      return;
    }
    let stale = false;
    loyaltyApi
      .dashboard(authFetch)
      .then((data) => {
        if (!stale) setDashboard(data);
      })
      .catch(() => {
        if (!stale) setDashboard(null);
      });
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

  const balance = dashboard?.currentPointsBalance ?? 0;
  const minPoints = dashboard?.minPointsToRedeem ?? 0;
  const stackingAllowed = dashboard?.allowStackingWithCoupons !== false;
  const blockedByCoupon = Boolean(coupon) && !stackingAllowed;

  const redeemable = useMemo(
    () => bestRewardFor(dashboard, { balance, subtotal, couponApplied: Boolean(coupon), stackingAllowed }),
    [dashboard, balance, subtotal, coupon, stackingAllowed],
  );

  // Already-claimed vouchers the cart can use, cheapest first
  const usable = useMemo(
    () => vouchers.filter((voucher) => !voucher.minOrderSubTotal || subtotal >= voucher.minOrderSubTotal),
    [vouchers, subtotal],
  );
  const selected = vouchers.find((voucher) => voucher.id === rewardRedemptionId) ?? null;
  const suggested = selected ?? usable[0] ?? null;

  // A coupon that forbids stacking takes the applied voucher off the order, so the
  // summary can never show both at once
  useEffect(() => {
    if (!active || !rewardRedemptionId || !coupon) return;
    if (dashboard && dashboard.allowStackingWithCoupons === false) setRewardRedemptionId(null);
  }, [active, coupon, dashboard, rewardRedemptionId, setRewardRedemptionId]);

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

  // Exchange points now, then hand the new voucher to the quote
  const redeemPoints = useCallback(async () => {
    if (!redeemable || redeeming) return;
    setRedeeming(true);
    setRedeemError("");
    try {
      const result: RedeemResult = await loyaltyApi.redeem(authFetch, redeemable.id, idempotencyKey());
      setRewardRedemptionId(result.redemption.id);
      setVouchers((current) => [result.redemption, ...current]);
      setDashboard((current) =>
        current ? { ...current, currentPointsBalance: result.remainingPointsBalance } : current,
      );
    } catch {
      setRedeemError(t("مقدرناش نستخدم النقاط، جرّب تاني"));
    } finally {
      setRedeeming(false);
    }
  }, [authFetch, redeemable, redeeming, setRewardRedemptionId, t]);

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

      {/* Points: exchange them here, from the program's own balance and rewards */}
      {!loyaltyEnabled ? null : !loggedIn ? (
        <p className="rounded-2xl bg-cream-50 px-4 py-3 text-[12px] font-semibold text-muted">
          {t("سجّل دخولك عشان تستخدم نقاطك")}
        </p>
      ) : loyaltyEnabled && redeemable ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-gold/15 px-4 py-3">
          <p className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-ink">
            <Gift className="size-4 shrink-0 text-gold" />
            <span className="truncate">
              {t("استخدم {points} نقطة لخصم {amount}", {
                points: redeemable.pointsCost,
                amount: discountValueLabel(redeemable, t, lang, redeemable.titleAr, redeemable.titleEn),
              })}
            </span>
          </p>
          <button
            type="button"
            onClick={redeemPoints}
            disabled={redeeming}
            className="shrink-0 rounded-xl bg-gold px-4 py-2 text-[11px] font-extrabold text-cocoa transition hover:opacity-90 disabled:opacity-60"
          >
            {redeeming ? t("جارٍ الاستبدال…") : t("استخدام")}
          </button>
        </div>
      ) : loyaltyEnabled && blockedByCoupon ? (
        <p className="rounded-2xl bg-cream-50 px-4 py-3 text-[12px] font-semibold text-muted">
          {t("ما ينفعش تستخدم نقاط مع كود خصم في نفس الطلب")}
        </p>
      ) : loyaltyEnabled && balance < minPoints && !selected ? (
        <p className="rounded-2xl bg-cream-50 px-4 py-3 text-[12px] font-semibold text-muted">
          {t("عندك {balance} نقطة، فاضل {missing} عشان تستخدمهم", {
            balance,
            missing: Math.max(0, minPoints - balance),
          })}
        </p>
      ) : null}

      {redeemError ? (
        <p role="alert" className="text-[11px] font-semibold text-brand">{redeemError}</p>
      ) : null}

      {/* Vouchers already claimed from the loyalty page */}
      {suggested ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-gold/15 px-4 py-3">
          <p className="flex min-w-0 items-center gap-2 text-[12px] font-bold text-ink">
            <Gift className="size-4 shrink-0 text-gold" />
            <span className="truncate">
              {selected
                ? localized(lang, selected.titleAr, selected.titleEn)
                : t("استبدل {points} نقطة لخصم ({amount})", {
                    points: suggested.pointsSpent,
                    amount: discountValueLabel(
                      suggested,
                      t,
                      lang,
                      suggested.titleAr,
                      suggested.titleEn,
                    ),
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
