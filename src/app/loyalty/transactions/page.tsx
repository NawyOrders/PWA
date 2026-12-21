import type { Metadata } from "next";
import { LoyaltyLedgerView } from "@/components/loyalty-ledger-view";

export const metadata: Metadata = {
  title: "سجل العمليات الأخيرة",
};

export default function LoyaltyTransactionsPage() {
  return <LoyaltyLedgerView />;
}
