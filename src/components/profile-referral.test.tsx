import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileView } from "@/components/profile-view";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

const toast = vi.fn();
const dashboard = (over: Record<string, unknown> = {}) => ({
  isLoyaltyEnabled: true, programNameAr: "نقاط", programNameEn: "Points", currencyValuePerPoint: 0.1,
  minPointsToRedeem: 50, allowStackingWithCoupons: false, currentPointsBalance: 250, currencyEquivalentAmount: 25,
  lifetimePointsEarned: 400, availableVouchersCount: 0, referralCode: "NAWY8F2K", pointsExpireAtUtc: null,
  tier: { currentTier: null, nextTier: null, pointsNeededForNextTier: 0, progressPercentage: 0 },
  nextRewardProgress: null, rewards: [], howToEarnMethods: [], streak: null, recentTransactions: [], ...over,
});

beforeEach(() => {
  toast.mockClear();
  Object.assign(ctx, {
    branding: { nameAr: "بابلو", nameEn: "Pablo", logoUrl: null },
    favorites: [], orders: [], lang: "ar", profile: { name: "Omar", avatar: null },
    loyaltyEnabled: true, loyaltyDashboard: dashboard(),
    logout: vi.fn(),
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, String(v)), text),
    toast,
  });
});

describe("the account screen's referral code", () => {
  it("shows the customer's own code and copies it", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<ProfileView />);
    const card = await screen.findByTestId("profile-referral");
    expect(card.textContent).toContain("NAWY8F2K");
    fireEvent.click(screen.getByRole("button", { name: "نسخ الكود" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("NAWY8F2K"));
    expect(toast).toHaveBeenCalledWith("تم نسخ الكود", "info");
  });

  it("stays hidden when the tenant has loyalty off", () => {
    Object.assign(ctx, { loyaltyEnabled: false });
    render(<ProfileView />);
    expect(screen.queryByTestId("profile-referral")).toBeNull();
  });

  it("stays hidden when the program has no code for this customer", () => {
    Object.assign(ctx, { loyaltyDashboard: dashboard({ referralCode: null }) });
    render(<ProfileView />);
    expect(screen.queryByTestId("profile-referral")).toBeNull();
  });
});
