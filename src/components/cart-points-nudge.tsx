"use client";

import { Coins, Flame, PartyPopper, Sparkles, TriangleAlert } from "lucide-react";
import { useApp } from "@/components/providers";
import { useCartPointsPreview } from "@/hooks/use-cart-points-preview";
import { formatPrice } from "@/lib/data";
import { localized, type CartPointsPreview } from "@/lib/loyalty";

/**
 * What the basket is worth in points, from POST /loyalty/preview-cart-points:
 * the estimate, the EGP value, the projected balance, the tenant's own upsell
 * nudge, the reward this order unlocks, and a stacking warning when the program
 * forbids a coupon next to a voucher. Nothing is shown that the server did not send.
 */
export function PointsNudgeCard({ preview }: { preview: CartPointsPreview | null }) {
  const { lang, t, loyaltyDashboard } = useApp();
  if (!preview || !preview.isLoyaltyEnabled) return null;

  const perPoint = loyaltyDashboard?.currencyValuePerPoint ?? null;
  const value = perPoint != null ? preview.estimatedPoints * perPoint : null;
  const unlockedTitle = localized(lang, preview.unlockedRewardTitleAr, preview.unlockedRewardTitleEn);
  const nudge = preview.upsellNudge ? localized(lang, preview.upsellNudge.messageAr, preview.upsellNudge.messageEn) : "";
  const stackingBlocked = preview.redemptionStackingBlockedByCoupon;
  const nothingToSay = preview.estimatedPoints <= 0 && !nudge && !(preview.unlocksNextReward && unlockedTitle) && !stackingBlocked;
  if (nothingToSay) return null;

  return (
    <section
      aria-label={t("نقاط الطلب ده")}
      data-testid="cart-points-nudge"
      className="card overflow-hidden border border-gold/30 bg-gold/10 p-4"
    >
      {preview.estimatedPoints > 0 ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 text-start">
            <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-cocoa">
              <Sparkles className="size-4 shrink-0 text-gold" />
              {t("هتكسب من الطلب ده")}
            </p>
            <p className="mt-1 text-[11px] leading-5 text-muted">
              {value != null ? t("تعادل {amount} جنيه", { amount: formatPrice(value) }) : null}
              {value != null ? " · " : null}
              {t("رصيدك المتوقع: {points} نقطة", { points: preview.projectedPointsBalance })}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-gold px-3 py-1.5 text-[13px] font-extrabold text-cocoa" dir="ltr">
            +{preview.estimatedPoints}
          </span>
        </div>
      ) : null}

      {nudge ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-white/70 px-3 py-2 text-[11px] font-semibold leading-5 text-cocoa">
          <Flame className="mt-0.5 size-3.5 shrink-0 text-brand" />
          <span>{nudge}</span>
        </p>
      ) : null}

      {preview.unlocksNextReward && unlockedTitle ? (
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-success-soft px-3 py-2 text-[11px] font-semibold leading-5 text-success">
          <PartyPopper className="mt-0.5 size-3.5 shrink-0" />
          <span>{t("الطلب ده هيفتحلك مكافأة: {title}", { title: unlockedTitle })}</span>
        </p>
      ) : null}

      {stackingBlocked ? (
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-pink-soft px-3 py-2 text-[11px] font-semibold leading-5 text-brand">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span>{t("ما ينفعش تستخدم كود خصم وقسيمة نقاط في نفس الطلب، اختار واحد منهم")}</span>
        </p>
      ) : null}

      <p className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-muted">
        <Coins className="size-3" />
        {t("النقاط بتتحسب على صافي الأكل بعد كل الخصومات، بدون التوصيل والضريبة")}
      </p>
    </section>
  );
}

/** The cart's own copy of the estimate: it fetches the preview and renders the card. */
export function CartPointsNudge() {
  const preview = useCartPointsPreview();
  return <PointsNudgeCard preview={preview} />;
}
