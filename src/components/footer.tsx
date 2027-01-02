"use client";

import Link from "next/link";
import { Clock3, Mail, MapPin, MessageCircle, PhoneCall } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { InstallButton } from "@/components/install-button";
import { useApp } from "@/components/providers";
import { useMenuCategories } from "@/hooks/use-tenant-menu";
import { branchHoursLabel, brandingName } from "@/lib/branding";

// Enough to fill the column without letting a long menu unbalance it
const QUICK_LINK_LIMIT = 5;

const companyLinks = [
  { label: "عن ناوي أوردرز", href: "/about" },
  { label: "سياسة الخصوصية", href: "/privacy-policy" },
  { label: "حذف الحساب", href: "/delete-account" },
  { label: "الشروط والأحكام", href: "/terms-and-conditions" },
];

export function Footer() {
  const { t, branding, lang, branches } = useApp();
  // The quick links are the tenant's own categories, not a fixed list for one restaurant
  const { data: categories } = useMenuCategories();
  const quickLinks = (categories ?? [])
    .map((category) => ((lang === "ar" ? category.nameAr || category.nameEn : category.nameEn || category.nameAr) ?? "").trim())
    .filter(Boolean)
    .slice(0, QUICK_LINK_LIMIT)
    .map((label) => ({ label, href: "/categories" }));
  // A tenant that has no categories yet still gets a way into the menu
  if (quickLinks.length === 0) quickLinks.push({ label: t("الأقسام"), href: "/categories" });
  const storeName = brandingName(branding, lang) ?? t("ناوي أوردرز");
  const phone = branding?.contactPhone?.trim() || "19885";
  const telHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const primaryBranch = branches.find((branch) => branch.isPrimary) ?? branches[0];
  const hours = primaryBranch ? branchHoursLabel(primaryBranch) : null;
  const listedBranches = branches.slice(0, 3);
  return (
    <footer className="mt-16 hidden border-t border-line bg-cream-50 lg:block">
      <div className="shell grid grid-cols-4 gap-10 py-14">
        <div>
          <div className="flex items-center gap-3">
            <LogoMark className="size-12" />
            <div>
              <p className="font-display text-xl font-extrabold text-brand">{storeName}</p>
              <p className="text-[11px] text-muted">{t("جوعك بيوصل بسرعة")}</p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-7 text-muted">
            {t("{name}: أكل طازة، توصيل لحد باب البيت، والدفع كاش أو أونلاين.", { name: storeName })}
          </p>
          <div className="mt-6 rounded-2xl border border-line bg-white p-4">
            <p className="text-xs text-muted">{t("خدمة العملاء والطلب")}</p>
            <a
              href={telHref}
              className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-brand transition hover:text-brand-dark"
              dir="ltr"
            >
              <PhoneCall className="size-5" />
              {phone}
            </a>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
              <Clock3 className="size-3.5" />
              {hours ?? t("يومياً من 11 صباحاً حتى 3 بعد منتصف الليل")}
            </p>
            {branding?.contactEmail || branding?.whatsAppUrl ? (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-brand">
                {branding?.contactEmail ? (
                  <a
                    href={`mailto:${branding.contactEmail}`}
                    className="flex items-center gap-1.5 transition hover:text-brand-dark"
                  >
                    <Mail className="size-3.5" />
                    {branding.contactEmail}
                  </a>
                ) : null}
                {branding?.whatsAppUrl ? (
                  <a
                    href={branding.whatsAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 transition hover:text-brand-dark"
                  >
                    <MessageCircle className="size-3.5" />
                    WhatsApp
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold">{t("الأقسام السريعة")}</h3>
          <ul className="mt-5 space-y-3 text-sm text-muted">
            {quickLinks.map((link, index) => (
              <li key={`${link.href}-${index}-${link.label}`}>
                <Link href={link.href} className="motion-underline inline-block py-1 transition hover:text-brand">
                  {t(link.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-base font-bold">{t("فروعنا في مصر")}</h3>
          <ul className="mt-5 space-y-4 text-sm text-muted">
            {listedBranches.map((branch) => (
              <li key={branch.id} className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-brand" />
                <span>
                  <span className="font-semibold text-ink/80">{t(branch.name)}</span>
                  {branch.address ? <span className="block text-[11px] leading-5">{t(branch.address)}</span> : null}
                </span>
              </li>
            ))}
            <li className="flex gap-2">
              <Clock3 className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>{hours ?? t("مواعيد العمل: يومياً 11 صباحاً - 3 صباحاً")}</span>
            </li>
          </ul>
          <div className="mt-6">
            <InstallButton />
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold">{t("عن ناوي أوردرز")}</h3>
          <ul className="mt-5 space-y-3 text-sm text-muted">
            {companyLinks.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="motion-underline inline-block py-1 transition hover:text-brand">
                  {t(link.label)}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 rounded-2xl bg-brand-soft/70 p-4 text-xs leading-6 text-brand-dark">
            {t("اطلب من خلال التطبيق واستمتع بتجربة أسرع وعروض حصرية.")}
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="shell flex items-center justify-between py-5 text-xs text-muted">
          <div className="flex items-center gap-5">
            <Link href="/profile" className="motion-underline inline-block py-1 transition hover:text-brand">
              {t("حسابي")}
            </Link>
            <Link href="/categories" className="motion-underline inline-block py-1 transition hover:text-brand">
              {t("الأقسام")}
            </Link>
            <Link href="/cart" className="motion-underline inline-block py-1 transition hover:text-brand">
              {t("السلة")}
            </Link>
            <Link href="/" className="motion-underline inline-block py-1 transition hover:text-brand">
              {t("الرئيسية")}
            </Link>
          </div>
          <p>{t("© 2026 ناوي أوردرز — جميع الحقوق محفوظة.")}</p>
        </div>
      </div>
    </footer>
  );
}
