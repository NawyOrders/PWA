import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PointsNudgeCard } from "@/components/cart-points-nudge";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

const preview = (over: Record<string, unknown> = {}) => ({
  isLoyaltyEnabled: true,
  redemptionStackingBlockedByCoupon: false,
  estimatedPoints: 56,
  currentPointsBalance: 320,
  projectedPointsBalance: 376,
  unlocksNextReward: false,
  unlockedRewardTitleAr: null,
  unlockedRewardTitleEn: null,
  upsellNudge: null,
  ...over,
});

beforeEach(() => {
  Object.assign(ctx, {
    lang: "ar",
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text),
    loyaltyDashboard: { currencyValuePerPoint: 0.5 },
  });
});

describe("PointsNudgeCard", () => {
  it("shows the estimate, its cash value and the projected balance", () => {
    render(<PointsNudgeCard preview={preview()} />);

    expect(screen.getByText("+56")).toBeInTheDocument();
    expect(screen.getByText(/تعادل 28 جنيه/)).toBeInTheDocument();
    expect(screen.getByText(/رصيدك المتوقع: 376 نقطة/)).toBeInTheDocument();
  });

  it("renders the tenant's own nudge message and the reward this order unlocks", () => {
    render(
      <PointsNudgeCard
        preview={preview({
          upsellNudge: {
            nudgeType: "PriceRangeBracket",
            additionalSpendNeeded: 20,
            extraPointsGain: 38,
            messageAr: "أضف منتجات بقيمة 20 جنيه لتربح +38 نقطة إضافية",
            messageEn: "x",
          },
          unlocksNextReward: true,
          unlockedRewardTitleAr: "خصم 50 جنيه",
          unlockedRewardTitleEn: "50 off",
        })}
      />,
    );

    expect(screen.getByText("أضف منتجات بقيمة 20 جنيه لتربح +38 نقطة إضافية")).toBeInTheDocument();
    expect(screen.getByText("الطلب ده هيفتحلك مكافأة: خصم 50 جنيه")).toBeInTheDocument();
  });

  it("warns that a coupon and a points voucher cannot share the order", () => {
    render(<PointsNudgeCard preview={preview({ redemptionStackingBlockedByCoupon: true })} />);

    expect(
      screen.getByText("ما ينفعش تستخدم كود خصم وقسيمة نقاط في نفس الطلب، اختار واحد منهم"),
    ).toBeInTheDocument();
  });

  it("keeps the estimate without inventing a cash value when the program's rate is unknown", () => {
    ctx.loyaltyDashboard = null;
    render(<PointsNudgeCard preview={preview()} />);

    expect(screen.getByText("+56")).toBeInTheDocument();
    expect(screen.queryByText(/تعادل/)).toBeNull();
  });

  it("renders nothing when the server reports the program off or has nothing to say", () => {
    const { container, rerender } = render(<PointsNudgeCard preview={preview({ isLoyaltyEnabled: false })} />);
    expect(container).toBeEmptyDOMElement();

    rerender(<PointsNudgeCard preview={preview({ estimatedPoints: 0 })} />);
    expect(container).toBeEmptyDOMElement();

    rerender(<PointsNudgeCard preview={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
