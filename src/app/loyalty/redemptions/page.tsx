import type { Metadata } from "next";
import { LoyaltyRedemptionsView } from "@/components/loyalty-redemptions-view";

export const metadata: Metadata = {
  title: "قسائمي",
};

export default function LoyaltyRedemptionsPage() {
  return <LoyaltyRedemptionsView />;
}
