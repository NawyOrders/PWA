"use client";

import Link from "next/link";
import { CircleHelp, Mail, MessageCircle, PhoneCall, Trash2 } from "lucide-react";
import { PolicyPage } from "@/components/policy-page";
import { useApp } from "@/components/providers";
import { policies, policyUpdated, privacyContactEmail } from "@/lib/account-data";

// The public privacy page Google Play links to: no sign-in, and it names who it speaks for
export function PrivacyPolicyView() {
  const { t, branding } = useApp();
  const phone = branding?.contactPhone?.trim();
  const whatsApp = branding?.whatsAppUrl?.trim();
  const contactStyle =
    "flex items-center gap-3 rounded-xl border border-[#e3dfdb] bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:border-ink/40";

  return (
    <PolicyPage title="سياسة الخصوصية" updated={policies.privacy.updated ?? policyUpdated} sections={policies.privacy.sections}>
      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <a href={`mailto:${privacyContactEmail}`} className={contactStyle}>
          <Mail className="size-4 text-muted" />
          <span dir="ltr">{privacyContactEmail}</span>
        </a>
        {phone ? (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={contactStyle}>
            <PhoneCall className="size-4 text-muted" />
            <span dir="ltr">{phone}</span>
          </a>
        ) : null}
        {whatsApp ? (
          <a href={whatsApp} target="_blank" rel="noreferrer" className={contactStyle}>
            <MessageCircle className="size-4 text-muted" />
            WhatsApp
          </a>
        ) : null}
        <Link href="/help" className={contactStyle}>
          <CircleHelp className="size-4 text-muted" />
          {t("المساعدة والدعم")}
        </Link>
      </div>

      <div className="mt-10 flex flex-col gap-4 rounded-2xl border border-[#e3dfdb] bg-[#fafafa] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-extrabold text-ink">{t("عايز تحذف حسابك؟")}</p>
          <p className="mt-1 text-[13px] leading-6 text-muted">
            {t("احذف حسابك وبياناتك الشخصية من غير تسجيل دخول. العملية بتاخد أقل من دقيقة.")}
          </p>
        </div>
        <Link
          href="/delete-account"
          className="motion-press inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#f5c2cc] bg-white px-5 text-sm font-bold text-[#c81e43] transition hover:bg-[#fef3f5]"
        >
          <Trash2 className="size-4" />
          {t("حذف الحساب")}
        </Link>
      </div>
    </PolicyPage>
  );
}
