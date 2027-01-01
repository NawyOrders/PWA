import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StreakCard, TierCard } from "@/components/loyalty-cards";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

const t = (text: string, vars?: Record<string, string | number>) =>
  Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text);

const streak = {
  isEnabled: true,
  currentStreakCount: 3,
  currentBadgeNameAr: "شعلة",
  currentBadgeNameEn: "Flame",
  longestStreakCount: 4,
  freezeShieldsCount: 1,
  currentMultiplier: 1.25,
  currentWindowDeadlineUtc: null,
  nextMilestone: {
    requiredStreak: 5,
    ordersRemaining: 2,
    bonusPoints: 150,
    pointMultiplier: 1.5,
    badgeNameAr: "عميل أسطوري",
    badgeNameEn: "Legend",
    grantFreezeShield: true,
  },
};

describe("StreakCard", () => {
  it("names the next milestone's badge, its multiplier and the shield it grants", () => {
    Object.assign(ctx, { lang: "ar", t });
    render(<StreakCard streak={streak} />);
    const card = screen.getByTestId("streak-card");
    expect(card.textContent).toContain("عميل أسطوري");
    expect(card.textContent).toContain("باقي 2 طلب");
    expect(card.textContent).toContain("150");
    expect(card.textContent).toContain("1.5x");
    expect(card.textContent).toContain("درع حماية");
  });

  it("leaves the shield out when the milestone does not grant one", () => {
    Object.assign(ctx, { lang: "ar", t });
    render(<StreakCard streak={{ ...streak, nextMilestone: { ...streak.nextMilestone, grantFreezeShield: false } }} />);
    const card = screen.getByTestId("streak-card");
    expect(card.textContent).not.toContain("+ درع حماية");
  });
});

describe("TierCard", () => {
  it("shows the current multiplier and the gap to the next tier", () => {
    Object.assign(ctx, { lang: "ar", t });
    render(
      <TierCard
        lifetimePoints={620}
        tier={{
          currentTier: { code: "Silver", nameAr: "فضي", nameEn: "Silver", minLifetimePoints: 500, multiplier: 1.25 },
          nextTier: { code: "Gold", nameAr: "ذهبي", nameEn: "Gold", minLifetimePoints: 1500, multiplier: 1.5 },
          pointsNeededForNextTier: 880,
          progressPercentage: 41,
        }}
      />,
    );
    const card = screen.getByTestId("tier-card");
    expect(card.textContent).toContain("فضي");
    expect(card.textContent).toContain("ذهبي");
    expect(card.textContent).toContain("880");
  });
});
