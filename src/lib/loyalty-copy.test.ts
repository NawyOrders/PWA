import { describe, expect, it } from "vitest";
import type { LoyaltyRewardType } from "@/lib/loyalty";
import {
  daysLeft,
  rewardDiscountText,
  rewardTermsText,
  voucherValueText,
  windowRemainingText,
} from "@/lib/loyalty-copy";

// The Arabic source strings are the keys; the test stand-in only fills the vars
const t = (text: string, vars?: Record<string, string | number>) =>
  Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text);

type RewardOverrides = {
  rewardType?: LoyaltyRewardType;
  discountValue?: number | null;
  maxDiscountAmount?: number | null;
  titleAr?: string;
  titleEn?: string;
  minOrderSubTotal?: number | null;
  redemptionValidityDays?: number | null;
};

const reward = (over: RewardOverrides = {}) => ({
  rewardType: "FixedDiscountVoucher" as LoyaltyRewardType,
  discountValue: 50,
  maxDiscountAmount: null,
  titleAr: "خصم 50 جنيه",
  titleEn: "50 off",
  minOrderSubTotal: 150,
  redemptionValidityDays: 30,
  ...over,
});

describe("loyalty copy", () => {
  it("writes a fixed discount as money in both forms", () => {
    expect(rewardDiscountText(reward(), t, "ar")).toBe("-50 جنيه");
    expect(voucherValueText(reward(), t, "ar")).toBe("خصم 50 جنيه");
  });

  it("keeps a percentage's cap with it, and never drops it", () => {
    const percent = reward({ rewardType: "PercentageDiscountVoucher", discountValue: 20, maxDiscountAmount: 75 });
    expect(rewardDiscountText(percent, t, "ar")).toBe("-20% (بحد أقصى 75 جنيه)");
    expect(rewardDiscountText({ ...percent, maxDiscountAmount: null }, t, "ar")).toBe("-20%");
  });

  it("names a free item by its own title and free delivery as free delivery", () => {
    expect(rewardDiscountText(reward({ rewardType: "FreeMenuItem", titleAr: "برجر مجاني" }), t, "ar")).toBe("برجر مجاني");
    expect(voucherValueText(reward({ rewardType: "FreeDeliveryVoucher" }), t, "ar")).toBe("توصيل مجاني");
  });

  it("prints only the terms the tenant actually set", () => {
    expect(rewardTermsText({ minOrderSubTotal: 100, redemptionValidityDays: 30 }, t)).toBe("بحد أدنى 100 ج.م · صالحة 30 يوم");
    expect(rewardTermsText({ minOrderSubTotal: null, redemptionValidityDays: 14 }, t)).toBe("صالحة 14 يوم");
    expect(rewardTermsText({ minOrderSubTotal: 0, redemptionValidityDays: null }, t)).toBe("");
  });

  it("counts a deadline in days and hours, then hours, then minutes", () => {
    const now = Date.parse("2026-12-27T00:00:00Z");
    expect(windowRemainingText("2026-12-29T06:00:00Z", t, now)).toBe("تنتهي خلال 2 يوم و 6 ساعة");
    expect(windowRemainingText("2026-12-27T05:00:00Z", t, now)).toBe("تنتهي خلال 5 ساعة");
    expect(windowRemainingText("2026-12-27T00:20:00Z", t, now)).toBe("تنتهي خلال 20 دقيقة");
    expect(windowRemainingText("2026-12-26T00:00:00Z", t, now)).toBeNull();
    expect(windowRemainingText(null, t, now)).toBeNull();
  });

  it("rounds a voucher's remaining days up and ignores a missing stamp", () => {
    const now = Date.parse("2026-12-27T00:00:00Z");
    expect(daysLeft("2026-12-28T10:00:00Z", now)).toBe(2);
    expect(daysLeft(null, now)).toBeNull();
    expect(daysLeft("not-a-date", now)).toBeNull();
  });
});
