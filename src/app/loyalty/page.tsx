import type { Metadata } from "next";
import { LoyaltyView } from "@/components/loyalty-view";

export const metadata: Metadata = {
  title: "نقاطي والمكافآت",
};

export default function LoyaltyPage() {
  return <LoyaltyView />;
}
