import type { Metadata } from "next";
import { PrivacyPolicyView } from "@/components/privacy-policy-view";

export const metadata: Metadata = {
  title: "سياسة الخصوصية",
  description: "البيانات التي نجمعها، وكيف نستخدمها ونحميها، وكيف تحذف حسابك. Privacy policy.",
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyView />;
}
