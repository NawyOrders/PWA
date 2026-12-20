"use client";

<<<<<<< HEAD
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BadgePercent, Ticket } from "lucide-react";
=======
import { useCallback, useEffect, useMemo, useState } from "react";
import { Gift, Tag, X } from "lucide-react";
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
import { useApp } from "@/components/providers";
import { authTransport } from "@/lib/api";
import { formatPrice } from "@/lib/data";
import {
<<<<<<< HEAD
  checkVoucherEligibility,
  localized,
  loyaltyApi,
  loyaltyErrorMessage,
  type LoyaltyDashboard,
=======
  loyaltyApi,
  localized,
  type LoyaltyDashboard,
  type RedeemResult,
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
  type Redemption,
  type RewardCard,
} from "@/lib/loyalty";
import { idempotencyKey } from "@/lib/tenant-orders";

<<<<<<< HEAD
type DiscountSpec = Pick<
  Redemption,
  "rewardType" | "discountValue" | "maxDiscountAmount" | "titleAr" | "titleEn"
>;

// What a voucher or reward takes off, formatted with a leading minus for monetary discounts
function discountValueText(
  item: DiscountSpec,
  t: (text: string, vars?: Record<string, string | number>) => string,
=======
type Translate = (text: string, vars?: Record<string, string | number>) => string;

// What a discount is worth, in the customer's words
function discountValueLabel(
  source: { rewardType: string; discountValue: number | null; maxDiscountAmount: number | null },
  t: Translate,
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
  lang: "ar" | "en",
  titleAr: string | null,
  titleEn: string | null,
): string {
<<<<<<< HEAD
  if (item.rewardType === "FreeDeliveryVoucher") return t("توصيل مجاني");
  if (item.rewardType === "PercentageDiscountVoucher") {
    const percent = item.discountValue ?? 0;
    return item.maxDiscountAmount
      ? `-${percent}% (${t("بحد أقصى {amount} جنيه", { amount: formatPrice(item.maxDiscountAmount) })})`
      : `-${percent}%`;
  }
  if (item.rewardType === "FreeMenuItem") return localized(lang, item.titleAr, item.titleEn);
  return `-${formatPrice(item.discountValue ?? 0)} ${t("جنيه")}`;
}

function freeItemBlockedReason(
  reward: Pick<RewardCard, "rewardType" | "menuItemId" | "itemSizeId" | "minOrderSubTotal">,
  subtotal: number,
  cartItems: { menuItemId: string; itemSizeId: string | null }[],
  fulfilment: "delivery" | "pickup",
  deliveryFee: number,
  quoteSource: "server" | "local",
): "min-order" | "missing-item" | "delivery-only" | null {
  if (reward.minOrderSubTotal != null && subtotal < reward.minOrderSubTotal) {
    return "min-order";
  }
  if (reward.rewardType === "FreeMenuItem") {
    const present = cartItems.some(
      (item) =>
        item.menuItemId === reward.menuItemId &&
        (reward.itemSizeId == null || item.itemSizeId === reward.itemSizeId),
    );
    if (!present) return "missing-item";
  }
  if (
    reward.rewardType === "FreeDeliveryVoucher" &&
    (fulfilment !== "delivery" || (quoteSource === "server" && !(Number(deliveryFee) > 0)))
  ) {
    return "delivery-only";
  }
  return null;
}

// The cart's unified discount card: promo code, loyalty points redemption, and active discount status
=======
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
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
export function CartDiscounts() {
  const {
    t,
    lang,
    lines,
    productById,
    fulfilment: mode,
    coupon,
    applyCoupon,
    clearCoupon,
    subtotal,
    loyaltyEnabled,
    loggedIn,
    sessionStatus,
    customer,
    authFetch,
    rewardRedemptionId,
    setRewardRedemptionId,
    checkoutTotals,
  } = useApp();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [vouchers, setVouchers] = useState<Redemption[]>([]);
<<<<<<< HEAD
  const [rewardsList, setRewardsList] = useState<RewardCard[]>([]);
  const [dashboard, setDashboard] = useState<LoyaltyDashboard | null>(null);
  const [loyaltyError, setLoyaltyError] = useState("");
  const [redeeming, setRedeeming] = useState(false);
=======
  const [dashboard, setDashboard] = useState<LoyaltyDashboard | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState("");
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02

  const active = loyaltyEnabled && loggedIn;
  const sessionReady = authTransport() !== "live" || sessionStatus === "active";
  const fulfilment = mode === "delivery" ? "delivery" : "pickup";

  // The program's own numbers: balance, minimum, conversion, stacking rule
  useEffect(() => {
    if (!active) {
      setVouchers([]);
<<<<<<< HEAD
      setRewardsList([]);
      setDashboard(null);
      setLoyaltyError("");
=======
      setDashboard(null);
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
      return;
    }
    if (!sessionReady) return;
    let stale = false;
<<<<<<< HEAD
    Promise.allSettled([
      loyaltyApi.redemptions(authFetch, "Available"),
      loyaltyApi.dashboard(authFetch),
    ]).then(async ([vouchersRes, dashRes]) => {
      if (stale) return;
      const loadedVouchers = vouchersRes.status === "fulfilled" ? vouchersRes.value : [];
      const loadedDash = dashRes.status === "fulfilled" ? dashRes.value : null;
      setVouchers(loadedVouchers);
      setDashboard(loadedDash);
      if (loadedDash?.rewards && loadedDash.rewards.length > 0) {
        setRewardsList(loadedDash.rewards);
      } else {
        try {
          const catalog = await loyaltyApi.rewards(authFetch);
          if (!stale) setRewardsList(catalog.items ?? []);
        } catch {
          if (!stale) setRewardsList([]);
        }
      }
    });
=======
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
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
    return () => {
      stale = true;
    };
  }, [active, sessionReady, customer?.customerId, authFetch]);

<<<<<<< HEAD
  const cartItems = useMemo(
    () =>
      lines.map((line) => ({
        menuItemId: line.productId,
        itemSizeId:
          productById(line.productId)?.sizes?.find((size) => size.label === line.size)?.id ?? null,
      })),
    [lines, productById],
=======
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
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
  );

  // Sync voucher metadata into context when selected id matches a fetched redemption
  const selected = useMemo(
    () => vouchers.find((voucher) => voucher.id === rewardRedemptionId) ?? null,
    [vouchers, rewardRedemptionId],
  );

  // When delivery address isn't picked on /cart yet, allow FreeDeliveryVoucher (fee isn't quoted yet)
  const checkDeliveryFee =
    fulfilment === "delivery" && checkoutTotals.source === "local" && !(checkoutTotals.deliveryFee > 0)
      ? 1
      : checkoutTotals.deliveryFee;

  // Check already-claimed Available vouchers compatible with the basket (ignoring stacking until click so row stays visible)
  const usableVoucher = useMemo(
    () =>
      vouchers.find((voucher) => {
        const check = checkVoucherEligibility({
          voucher,
          cartSubTotal: subtotal,
          cartItems,
          fulfilment,
          deliveryFee: checkDeliveryFee,
          couponApplied: false,
          allowStackingWithCoupons: true,
        });
        return check.ok;
      }) ?? null,
    [vouchers, subtotal, cartItems, fulfilment, checkDeliveryFee],
  );

  // Rewards from dashboard (or catalog fallback) so customers can redeem points directly on /cart
  const availableRewards = useMemo(
    () => rewardsList.filter((reward) => !reward.isCustomerLimitReached),
    [rewardsList],
  );

  const compatibleRewards = useMemo(
    () =>
      availableRewards.filter(
        (reward) =>
          freeItemBlockedReason(
            reward,
            subtotal,
            cartItems,
            fulfilment,
            checkoutTotals.deliveryFee,
            checkoutTotals.source,
          ) === null,
      ),
    [availableRewards, subtotal, cartItems, fulfilment, checkoutTotals.deliveryFee, checkoutTotals.source],
  );

  const unlockedReward = useMemo(
    () => compatibleRewards.find((reward) => reward.isUnlocked) ?? null,
    [compatibleRewards],
  );

  // Unlocked reward blocked by cart conditions (e.g. minOrderSubTotal) gets its own clear hint
  const blockedUnlockedReward = useMemo(() => {
    if (usableVoucher || unlockedReward) return null;
    return availableRewards.find((reward) => reward.isUnlocked) ?? null;
  }, [usableVoucher, unlockedReward, availableRewards]);

  const blockedUnlockedReason = useMemo(() => {
    if (!blockedUnlockedReward) return null;
    return freeItemBlockedReason(
      blockedUnlockedReward,
      subtotal,
      cartItems,
      fulfilment,
      checkoutTotals.deliveryFee,
      checkoutTotals.source,
    );
  }, [blockedUnlockedReward, subtotal, cartItems, fulfilment, checkoutTotals.deliveryFee, checkoutTotals.source]);

  const lockedReward = useMemo(() => {
    if (usableVoucher || unlockedReward || blockedUnlockedReward) return null;
    return compatibleRewards[0] ?? availableRewards[0] ?? null;
  }, [usableVoucher, unlockedReward, blockedUnlockedReward, compatibleRewards, availableRewards]);

  const allowStacking = dashboard?.allowStackingWithCoupons ?? true;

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
      setLoyaltyError("");
    } else {
      setError(result.message);
    }
  };

<<<<<<< HEAD
  const handleUseLoyalty = async () => {
    if (redeeming) return;
    setLoyaltyError("");

    if (usableVoucher) {
      const check = checkVoucherEligibility({
        voucher: usableVoucher,
        cartSubTotal: subtotal,
        cartItems,
        fulfilment,
        deliveryFee: checkDeliveryFee,
        couponApplied: Boolean(coupon),
        allowStackingWithCoupons: allowStacking,
      });
      if (!check.ok) {
        setLoyaltyError(check.reason);
        return;
      }
      setRewardRedemptionId(usableVoucher.id, usableVoucher);
      return;
    }

    if (unlockedReward) {
      if (coupon && !allowStacking) {
        setLoyaltyError("اختار كود خصم أو قسيمة نقاط، مش الاتنين مع بعض");
        return;
      }
      setRedeeming(true);
      try {
        const res = await loyaltyApi.redeem(authFetch, unlockedReward.id, idempotencyKey());
        setVouchers((prev) => [
          res.redemption,
          ...prev.filter((item) => item.id !== res.redemption.id),
        ]);
        setDashboard((prev) =>
          prev
            ? {
                ...prev,
                currentPointsBalance: res.remainingPointsBalance,
              }
            : prev,
        );
        setRewardRedemptionId(res.redemption.id, res.redemption);
      } catch (err) {
        setLoyaltyError(loyaltyErrorMessage(err));
      } finally {
        setRedeeming(false);
      }
    }
  };

  const suggestedSpec =
    selected ?? usableVoucher ?? unlockedReward ?? blockedUnlockedReward ?? lockedReward;
  const isDisabled = Boolean(blockedUnlockedReward || lockedReward);
  const rewardPointsCost = usableVoucher
    ? usableVoucher.pointsSpent
    : (unlockedReward ?? blockedUnlockedReward ?? lockedReward)?.pointsCost ?? 0;
=======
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
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02

  return (
    <section aria-label={t("كود الخصم والقسائم")}>
      <div className="card space-y-2.5 p-3.5 lg:p-4">
        {/* Row 1: Promo code input */}
        <div className="flex items-center gap-2 rounded-2xl border border-line/80 bg-cream-50/70 p-1.5 ps-3 transition focus-within:border-brand/45 focus-within:bg-white">
          <Ticket className="size-4 shrink-0 text-brand" />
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
            className="h-9 min-w-0 flex-1 bg-transparent text-xs font-medium text-ink placeholder:text-muted outline-none"
          />
          <button
            type="button"
            onClick={applyCode}
            disabled={checking || !code.trim()}
            className="h-9 shrink-0 rounded-xl bg-brand-soft px-4 text-xs font-extrabold text-brand transition hover:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {checking ? t("جارٍ التحقق") : t("تطبيق")}
          </button>
        </div>
<<<<<<< HEAD
        {error ? (
          <p role="alert" className="px-1 text-[11px] font-semibold text-brand">
            {t(error)}
=======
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
>>>>>>> 5c579e064a8e3857f8d4b8ff13f6d881b4007c02
          </p>
        ) : null}

        {/* Row 2: Loyalty points exchange / voucher row (from real tenant loyalty API) */}
        {loyaltyEnabled && !loggedIn ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold/25 bg-gold/15 px-3.5 py-2.5">
            <p className="flex min-w-0 items-center gap-2 text-[12px] font-extrabold text-cocoa">
              <BadgePercent className="size-4 shrink-0 text-gold" />
              <span className="truncate">{t("سجّل دخولك لاستخدام نقاط الولاء")}</span>
            </p>
            <Link
              href="/login"
              className="shrink-0 rounded-xl bg-gold px-4 py-2 text-[11px] font-extrabold text-cocoa transition hover:opacity-90"
            >
              {t("تسجيل الدخول")}
            </Link>
          </div>
        ) : active && suggestedSpec ? (
          <div>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold/25 bg-gold/15 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-2 text-[12px] font-extrabold text-cocoa">
                  <BadgePercent className="size-4 shrink-0 text-gold" />
                  <span className="truncate">
                    {selected
                      ? `${localized(lang, selected.titleAr, selected.titleEn)}${
                          checkoutTotals.loyaltyDiscountAmount > 0
                            ? ` (-${formatPrice(checkoutTotals.loyaltyDiscountAmount)} ${t("جنيه")})`
                            : ""
                        }`
                      : t("استبدل {points} نقطة لخصم ({amount})", {
                          points: rewardPointsCost,
                          amount: discountValueText(suggestedSpec, t, lang),
                        })}
                  </span>
                </p>
                {blockedUnlockedReward && blockedUnlockedReason === "min-order" ? (
                  <p className="mt-0.5 ps-6 text-[10px] font-semibold text-muted">
                    {t("الحد الأدنى للطلب {amount} جنيه", {
                      amount: formatPrice(blockedUnlockedReward.minOrderSubTotal ?? 0),
                    })}
                  </p>
                ) : blockedUnlockedReward && blockedUnlockedReason === "missing-item" ? (
                  <p className="mt-0.5 ps-6 text-[10px] font-semibold text-muted">
                    {t("أضف الصنف المشمول للسلة أولاً")}
                  </p>
                ) : lockedReward && dashboard ? (
                  <p className="mt-0.5 ps-6 text-[10px] font-semibold text-muted">
                    {t("رصيدك الحالي: {points} نقطة", { points: dashboard.currentPointsBalance })}
                    {" · "}
                    {t("ناقصك {points} نقطة", { points: lockedReward.pointsNeeded })}
                  </p>
                ) : null}
              </div>
              {selected ? (
                <button
                  type="button"
                  onClick={() => {
                    setLoyaltyError("");
                    setRewardRedemptionId(null);
                  }}
                  className="shrink-0 rounded-xl bg-white px-4 py-2 text-[11px] font-extrabold text-ink shadow-soft transition hover:bg-cream-100"
                >
                  {t("إزالة")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleUseLoyalty}
                  disabled={redeeming || isDisabled}
                  className="shrink-0 rounded-xl bg-gold px-4 py-2 text-[11px] font-extrabold text-cocoa transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {redeeming ? t("جاري الاستبدال…") : t("استخدام")}
                </button>
              )}
            </div>
            {loyaltyError ? (
              <p role="alert" className="mt-1.5 px-1 text-[11px] font-semibold text-brand">
                {loyaltyError}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Row 3: Applied promo code row */}
        {coupon ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand/15 bg-brand-soft px-3.5 py-2.5">
            <p className="flex min-w-0 items-center gap-2 text-[12px] font-extrabold text-brand">
              <Ticket className="size-4 shrink-0" />
              <span className="truncate">
                {t("الكود {code} مطبق", { code: coupon })}
                {checkoutTotals.couponDiscountAmount > 0
                  ? ` (-${formatPrice(checkoutTotals.couponDiscountAmount)} ${t("جنيه")})`
                  : ""}
              </span>
            </p>
            <button
              type="button"
              onClick={() => clearCoupon()}
              aria-label={t("إزالة الكود")}
              className="shrink-0 rounded-xl bg-brand px-4 py-2 text-[11px] font-extrabold text-brand-contrast transition hover:bg-brand-dark"
            >
              {t("إزالة")}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
