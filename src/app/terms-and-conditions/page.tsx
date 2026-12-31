import type { Metadata } from "next";
import { TermsView } from "@/components/terms-view";

export const metadata: Metadata = {
  title: "الشروط والأحكام",
  description: "القواعد التي تنطبق على الطلب والدفع والإلغاء والمكافآت. Terms & Conditions.",
};

export default function TermsPage() {
  return <TermsView />;
}
