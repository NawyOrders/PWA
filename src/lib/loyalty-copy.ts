// The words the loyalty surfaces put on API data.
// One place for the reward-type, status and value wording so the catalog, the
// voucher wallet and the cart all describe the same reward the same way.

import { formatPrice } from "@/lib/data";
import {
  localized,
  type LoyaltyRewardType,
  type RedemptionStatus,
  type RewardCard,
} from "@/lib/loyalty";

export type Translate = (text: string, vars?: Record<string, string | number>) => string;

export const REWARD_TYPE_LABEL: Record<LoyaltyRewardType, string> = {
  FreeMenuItem: "صنف مجاني",
  FixedDiscountVoucher: "خصم ثابت",
  PercentageDiscountVoucher: "خصم نسبة",
  FreeDeliveryVoucher: "توصيل مجاني",
};

export const REDEMPTION_STATUS_LABEL: Record<RedemptionStatus, string> = {
  Available: "متاحة للاستخدام",
  AppliedToOrder: "قيد الطلب",
  Consumed: "مستخدمة",
  Refunded: "مستردة",
};

type DiscountSpec = {
  rewardType: LoyaltyRewardType;
  discountValue: number | null;
  maxDiscountAmount: number | null;
  titleAr: string;
  titleEn: string;
};

/** What a reward takes off, with a leading minus for the money cases. */
export function rewardDiscountText(item: DiscountSpec, t: Translate, lang: "ar" | "en"): string {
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

/** The same value written as a sentence: "خصم 50 جنيه". */
export function voucherValueText(item: DiscountSpec, t: Translate, lang: "ar" | "en"): string {
  if (item.rewardType === "FreeDeliveryVoucher") return t("توصيل مجاني");
  if (item.rewardType === "PercentageDiscountVoucher") {
    const percent = item.discountValue ?? 0;
    return item.maxDiscountAmount
      ? `-${percent}% (${t("بحد أقصى {amount} جنيه", { amount: formatPrice(item.maxDiscountAmount) })})`
      : `-${percent}%`;
  }
  if (item.rewardType === "FreeMenuItem") return localized(lang, item.titleAr, item.titleEn);
  return t("خصم {amount} جنيه", { amount: formatPrice(item.discountValue ?? 0) });
}

/** "حد أدنى 100 ج.م · صالحة 30 يوم" — only the parts the tenant actually set. */
export function rewardTermsText(
  reward: Pick<RewardCard, "minOrderSubTotal" | "redemptionValidityDays">,
  t: Translate,
): string {
  const parts: string[] = [];
  if (reward.minOrderSubTotal != null && reward.minOrderSubTotal > 0) {
    parts.push(t("بحد أدنى {amount} ج.م", { amount: formatPrice(reward.minOrderSubTotal) }));
  }
  if (reward.redemptionValidityDays != null && reward.redemptionValidityDays > 0) {
    parts.push(t("صالحة {days} يوم", { days: reward.redemptionValidityDays }));
  }
  return parts.join(" · ");
}

/** Days left on a tenant UTC stamp, rounded up; null when it has no expiry. */
export function daysLeft(iso: string | null | undefined, now: number = Date.now()): number | null {
  const time = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(time)) return null;
  return Math.ceil((time - now) / 86_400_000);
}

/** "تنتهي خلال يومين و 6 ساعات" for the streak window's own deadline. */
export function windowRemainingText(
  iso: string | null | undefined,
  t: Translate,
  now: number = Date.now(),
): string | null {
  const time = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(time)) return null;
  const left = time - now;
  if (left <= 0) return null;
  const hours = Math.floor(left / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days >= 1) return t("تنتهي خلال {days} يوم و {hours} ساعة", { days, hours: hours % 24 });
  if (hours >= 1) return t("تنتهي خلال {hours} ساعة", { hours });
  return t("تنتهي خلال {minutes} دقيقة", { minutes: Math.max(1, Math.floor(left / 60_000)) });
}
