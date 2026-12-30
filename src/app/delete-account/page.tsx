import type { Metadata } from "next";
import { DeleteAccountView } from "@/components/delete-account-view";

export const metadata: Metadata = {
  title: "حذف الحساب",
  description: "احذف حسابك وبياناتك الشخصية من غير تسجيل دخول. Delete your account and personal data.",
};

export default function DeleteAccountPage() {
  return <DeleteAccountView />;
}
