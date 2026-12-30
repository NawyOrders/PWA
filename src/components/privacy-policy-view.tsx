"use client";

import Link from "next/link";
import { CircleHelp, Mail, MessageCircle, PhoneCall, Trash2 } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { useApp } from "@/components/providers";
import { MobilePageHeader } from "@/components/ui";
import { policies, policyUpdated, privacyContactEmail } from "@/lib/account-data";
import { brandingName } from "@/lib/branding";

// The public privacy page Google Play links to: no sign-in, and it names who it speaks for
export function PrivacyPolicyView() {
  const { t, lang, branding } = useApp();
  const storeName = brandingName(branding, lang);
  const phone = branding?.contactPhone?.trim();
  const whatsApp = branding?.whatsAppUrl?.trim();
  const sections = policies.privacy.sections;
  const contactStyle =
    "flex items-center gap-3 rounded-xl border border-[#e3dfdb] bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:border-ink/40";

  return (
    <div className="pb-16">
      <MobilePageHeader title="" backHref="/" />

      <div className="shell">
        <div className="mx-auto max-w-[1000px] lg:pt-10">
          <header className="border-b border-[#e3dfdb] pb-8">
            <div className="flex items-center gap-2.5">
              <LogoMark className="size-9" />
              <p className="text-sm font-bold text-muted">
                {storeName ? `${storeName} · ${t("ناوي أوردرز")}` : t("ناوي أوردرز")}
              </p>
            </div>
            <h1 className="mt-5 text-[28px] font-extrabold leading-tight text-ink lg:text-4xl">{t("سياسة الخصوصية")}</h1>
            <p className="mt-2 text-sm text-muted">
              {t("آخر تحديث: {date}", { date: t(policies.privacy.updated ?? policyUpdated) })}
            </p>
          </header>

          <div className="mt-8 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
            <nav aria-label={t("محتويات الصفحة")} className="hidden lg:block">
              <div className="sticky top-28">
                <p className="text-xs font-extrabold text-ink">{t("محتويات الصفحة")}</p>
                <ul className="mt-3 space-y-0.5 border-s border-[#e3dfdb]">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="-ms-px block border-s border-transparent py-1.5 ps-4 text-[13px] text-muted transition hover:border-ink hover:text-ink"
                      >
                        {t(section.title)}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>

            <article className="min-w-0 max-w-[660px]">
              {sections.map((section, index) => (
                <section key={section.id} id={section.id} className={`scroll-mt-28 ${index > 0 ? "mt-10" : ""}`}>
                  <h2 className="text-lg font-extrabold text-ink lg:text-xl">{t(section.title)}</h2>
                  <p className="mt-3 text-[15px] leading-8 text-ink/75">{t(section.body)}</p>
                  {section.items ? (
                    <ul className="mt-3 list-disc space-y-2 ps-5 text-[15px] leading-7 text-ink/75 marker:text-line-strong">
                      {section.items.map((item) => (
                        <li key={item}>{t(item)}</li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}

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
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
