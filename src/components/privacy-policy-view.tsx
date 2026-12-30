"use client";

import Link from "next/link";
import { CircleHelp, Mail, MessageCircle, PhoneCall, Trash2 } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { PolicySections } from "@/components/policy-sections";
import { useApp } from "@/components/providers";
import { MobilePageHeader, buttonStyles } from "@/components/ui";
import { policies, policyUpdated } from "@/lib/account-data";
import { brandingName } from "@/lib/branding";

// The public privacy page Google Play links to: no sign-in, and it names who it speaks for
export function PrivacyPolicyView() {
  const { t, lang, branding } = useApp();
  const storeName = brandingName(branding, lang);
  const phone = branding?.contactPhone?.trim();
  const email = branding?.contactEmail?.trim();
  const whatsApp = branding?.whatsAppUrl?.trim();
  const contactStyle = "flex items-center gap-2 text-sm font-bold text-brand transition hover:text-brand-dark";

  return (
    <div className="pb-12">
      <MobilePageHeader title="" backHref="/" />

      <div className="shell">
        <article className="card mx-auto max-w-[640px] px-5 py-7 lg:mt-8 lg:max-w-3xl lg:px-10 lg:py-10">
          <header className="flex flex-col items-center border-b border-line pb-6 text-center">
            <LogoMark className="size-14" />
            <h1 className="mt-3 text-2xl font-extrabold text-ink lg:text-3xl">{t("سياسة الخصوصية")}</h1>
            <p className="mt-1.5 text-sm font-bold text-brand">
              {storeName ? `${storeName} · ${t("ناوي أوردرز")}` : t("ناوي أوردرز")}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {t("آخر تحديث: {date}", { date: t(policies.privacy.updated ?? policyUpdated) })}
            </p>
          </header>

          <div className="mt-6">
            <PolicySections sections={policies.privacy.sections} />
          </div>

          <div className="mt-4 space-y-3 rounded-2xl bg-cream-50 p-4">
            {phone ? (
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={contactStyle}>
                <PhoneCall className="size-4" />
                <span dir="ltr">{phone}</span>
              </a>
            ) : null}
            {email ? (
              <a href={`mailto:${email}`} className={contactStyle}>
                <Mail className="size-4" />
                <span dir="ltr">{email}</span>
              </a>
            ) : null}
            {whatsApp ? (
              <a href={whatsApp} target="_blank" rel="noreferrer" className={contactStyle}>
                <MessageCircle className="size-4" />
                WhatsApp
              </a>
            ) : null}
            <Link href="/help" className={contactStyle}>
              <CircleHelp className="size-4" />
              {t("المساعدة والدعم")}
            </Link>
          </div>

          <Link
            href="/delete-account"
            className={buttonStyles({ variant: "outline", block: true, className: "mt-7" })}
          >
            <Trash2 className="size-4" />
            {t("حذف الحساب")}
          </Link>
        </article>
      </div>
    </div>
  );
}
