import type { Metadata } from "next";
import { LoyaltyRewardsView } from "@/components/loyalty-rewards-view";

export const metadata: Metadata = {
  title: "كل المكافآت",
};

export default function LoyaltyRewardsPage() {
  return <LoyaltyRewardsView />;
}
