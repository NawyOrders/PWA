"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import { Printer, ReceiptText, Shield, Store, Undo2, type LucideProps } from "lucide-react";
import { PolicyPage } from "@/components/policy-page";
import { useApp } from "@/components/providers";
import { termsAndConditions } from "@/lib/account-data";

type HighlightId = (typeof termsAndConditions.highlights)[number]["id"];

const highlightIcons: Record<HighlightId, ComponentType<LucideProps>> = {
  direct: Store,
  pricing: ReceiptText,
  cancellation: Undo2,
};

// Public, like the privacy page, and laid out the same way
export function TermsView() {
  const { t } = useApp();
  const { title, updated, summary, highlights, sections } = termsAndConditions;

  return (
    <PolicyPage
      title={title}
      updated={updated}
      summary={summary}
      sections={sections}
      numbered
      meta={
        <>
          <p>{t("حوالي دقيقتين قراءة")}</p>
          <button
            type="button"
            onClick={() => window.print()}
            className="motion-press inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 font-semibold text-ink transition hover:border-ink/40 print:hidden"
          >
            <Printer className="size-4 text-muted" />
            {t("طباعة / PDF")}
          </button>
        </>
      }
      intro={
        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          {highlights.map((highlight) => {
            const Icon = highlightIcons[highlight.id];
            return (
              <li key={highlight.id} className="rounded-2xl border border-line bg-white p-5">
                <Icon className="size-5 text-brand" />
                <p className="mt-3 text-sm font-extrabold text-ink">{t(highlight.title)}</p>
                <p className="mt-1 text-[13px] leading-6 text-muted">{t(highlight.body)}</p>
              </li>
            );
          })}
        </ul>
      }
    >
      <Link
        href="/privacy-policy"
        className="mt-8 inline-flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:border-ink/40 print:hidden"
      >
        <Shield className="size-4 text-muted" />
        {t("سياسة الخصوصية")}
      </Link>
    </PolicyPage>
  );
}
