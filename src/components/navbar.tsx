"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, ClipboardList, Home, ShoppingCart, Star, UserRound } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { LanguageToggle } from "@/components/language-toggle";
import { useApp } from "@/components/providers";
import { useNotifications } from "@/components/notifications-provider";
import { brandingName } from "@/lib/branding";
import { loginHref } from "@/lib/routes";
import { loyaltyApi } from "@/lib/loyalty";

const links = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/orders", label: "الطلبات", icon: ClipboardList },
  { href: "/profile", label: "حسابي", icon: UserRound },
];

export function Navbar() {
  const pathname = usePathname();
  const { authFetch, count, t, loggedIn, openLoginPrompt, branding, lang, loyaltyEnabled } = useApp();
  const { unreadCount } = useNotifications();

  // The live balance behind the points pill: only fetched when the program is on
  const [points, setPoints] = useState<number | null>(null);
  useEffect(() => {
    if (!loyaltyEnabled || !loggedIn) {
      setPoints(null);
      return;
    }
    let stale = false;
    loyaltyApi
      .dashboard(authFetch)
      .then((data) => {
        if (!stale) setPoints(data.currentPointsBalance);
      })
      .catch(() => {
        if (!stale) setPoints(null);
      });
    return () => {
      stale = true;
    };
  }, [authFetch, loggedIn, loyaltyEnabled]);
  const storeName = brandingName(branding, lang);
  const cartActive = pathname === "/cart" || pathname.startsWith("/checkout");

  return (
    <header className="motion-header sticky top-0 z-40 hidden border-b border-line bg-white/95 backdrop-blur lg:block">
      <div className="shell flex h-[88px] items-center">
        <div className="flex w-60 items-center justify-start">
          <Link
            href="/"
            aria-label={t("ناوي أوردرز - الرئيسية")}
            className="motion-press inline-flex min-w-0 items-center gap-3"
          >
            <LogoMark className="size-14 shrink-0 transition-transform duration-300 hover:-rotate-3" />
            {storeName ? (
              <span className="min-w-0 truncate font-display text-lg font-extrabold text-brand">
                {storeName}
              </span>
            ) : null}
          </Link>
        </div>

        <nav className="flex flex-1 items-center justify-center gap-10" aria-label={t("التنقل الرئيسي")}>
          {links.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname === link.href || pathname.startsWith(`${link.href}/`);
            const Icon = link.icon;
            // Account and orders are private: guests get the same login hand-off // the mobile
            const needsLogin = !loggedIn && (link.href === "/profile" || link.href === "/orders");
            return (
              <Link
                key={link.href}
                href={needsLogin ? loginHref(link.href) : link.href}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-2.5 py-8 text-[15px] font-semibold transition-colors ${
                  active ? "text-brand" : "text-ink/70 hover:text-brand"
                }`}
              >
                <Icon className="size-[22px] transition-transform duration-300 group-hover:-translate-y-0.5" strokeWidth={active ? 2.3 : 1.8} />
                {t(link.label)}
                {active ? (
                  <span className="motion-pop absolute inset-x-0 bottom-3 mx-auto h-[3px] w-16 rounded-full bg-brand" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <LanguageToggle />
          {loyaltyEnabled && loggedIn && points !== null ? (
            <Link
              href="/loyalty"
              aria-label={t("نقاطي والمكافآت")}
              className="motion-press flex h-12 items-center gap-2 rounded-full bg-gold/15 px-4 text-sm font-extrabold text-cocoa transition-colors hover:bg-gold/25"
            >
              <Star className="size-4 fill-gold text-gold" strokeWidth={0} />
              <span key={points} className="motion-badge-pop inline-block">{points}</span>
              <span className="text-[11px] font-bold">{t("نقطة")}</span>
            </Link>
          ) : null}
          <Link
            href="/notifications"
            aria-label={t("الإشعارات")}
            className="motion-press relative grid size-12 place-items-center rounded-full bg-brand-soft text-brand transition-colors hover:bg-brand/15"
          >
            <Bell className="size-5" />
            {unreadCount > 0 ? (
              <span className="motion-badge-pop absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-extrabold leading-5 text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            ) : null}
          </Link>
          <Link
            href="/cart"
            onClick={(event) => {
              if (!loggedIn) {
                event.preventDefault();
                openLoginPrompt();
              }
            }}
            className={`motion-press flex h-12 items-center gap-2 rounded-full px-4 text-sm font-bold transition-all duration-300 hover:-translate-y-0.5 ${
              cartActive ? "bg-brand text-white" : "bg-brand-soft text-brand hover:bg-brand/15"
            }`}
          >
            <ShoppingCart className="size-5" strokeWidth={2} />
            <span>
              {t("السلة")} (<span key={count} className="motion-badge-pop inline-block">{count}</span>)
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
