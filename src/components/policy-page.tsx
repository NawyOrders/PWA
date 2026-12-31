"use client";

import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { useApp } from "@/components/providers";
import { MobilePageHeader } from "@/components/ui";
import type { PolicySection } from "@/lib/account-data";
import { brandingName } from "@/lib/branding";

type PolicyPageProps = {
  title: string;
  updated: string;
  sections: readonly (Omit<PolicySection, "body"> & { body?: string })[];
  summary?: string;
  /** Sits beside the last updated date */
  meta?: ReactNode;
  /** Sits between the header and the sections */
  intro?: ReactNode;
  numbered?: boolean;
  /** Follows the last section */
  children?: ReactNode;
};

// The layout the public legal pages share: header, table of contents, article
export function PolicyPage({ title, updated, sections, summary, meta, intro, numbered, children }: PolicyPageProps) {
  const { t, lang, branding } = useApp();
  const storeName = brandingName(branding, lang);

  return (
    <div className="pb-16">
      <MobilePageHeader title="" backHref="/" className="print:hidden" />

      <div className="shell">
        <div className="mx-auto max-w-[1000px] lg:pt-10">
          <header className="border-b border-[#e3dfdb] pb-8">
            <div className="flex items-center gap-2.5">
              <LogoMark className="size-9" />
              <p className="text-sm font-bold text-muted">
                {storeName ? `${storeName} · ${t("ناوي أوردرز")}` : t("ناوي أوردرز")}
              </p>
            </div>
            <h1 className="mt-5 text-[28px] font-extrabold leading-tight text-ink lg:text-4xl">{t(title)}</h1>
            {summary ? <p className="mt-3 max-w-[660px] text-[15px] leading-7 text-ink/75">{t(summary)}</p> : null}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm text-muted">
              <p>{t("آخر تحديث: {date}", { date: t(updated) })}</p>
              {meta}
            </div>
          </header>

          {intro}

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
                  <h2 className="text-lg font-extrabold text-ink lg:text-xl">
                    {numbered ? (
                      <span aria-hidden className="me-2.5 text-brand">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                    ) : null}
                    {t(section.title)}
                  </h2>
                  {section.body ? <p className="mt-3 text-[15px] leading-8 text-ink/75">{t(section.body)}</p> : null}
                  {section.items ? (
                    <ul className="mt-3 list-disc space-y-2 ps-5 text-[15px] leading-7 text-ink/75 marker:text-line-strong">
                      {section.items.map((item) => (
                        <li key={item}>{t(item)}</li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}

              {children}
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
