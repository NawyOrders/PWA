"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Home, ShoppingCart, Star, UserRound } from "lucide-react";
import { useApp } from "@/components/providers";
import { loginHref } from "@/lib/routes";

export function BottomNav() {
  const pathname = usePathname();
  const { count, t, loggedIn, loyaltyEnabled, openLoginPrompt } = useApp();

  // Points get their own door once the tenant turns the program on
  const items = [
    { href: "/", label: "الرئيسية", icon: Home },
    { href: "/orders", label: "طلباتي", icon: ClipboardList },
    ...(loyaltyEnabled ? [{ href: "/loyalty", label: "نقاطي", icon: Star }] : []),
    { href: "/cart", label: "السلة", icon: ShoppingCart },
    { href: "/profile", label: "حسابي", icon: UserRound },
  ];

  return (
    <nav
      className="motion-nav-in fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-white/97 pb-[env(safe-area-inset-bottom)] shadow-[0_-14px_40px_-28px_rgba(80,40,20,0.5)] backdrop-blur lg:hidden"
      aria-label={t("التنقل السفلي")}
    >
      <div
        className={`mx-auto grid max-w-lg px-2 pb-1 pt-2.5 ${items.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}
      >
        {items.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          const needsLogin =
            !loggedIn && (item.href === "/profile" || item.href === "/orders" || item.href === "/loyalty");
          return (
            <Link
              key={item.href}
              href={needsLogin ? loginHref(item.href) : item.href}
              onClick={(event) => {
                if (item.href === "/cart" && !loggedIn) {
                  event.preventDefault();
                  openLoginPrompt();
                }
              }}
              aria-current={active ? "page" : undefined}
              className={`group relative flex flex-col items-center gap-1.5 rounded-2xl py-1.5 text-[11px] font-semibold transition-colors ${
                active ? "text-brand" : "text-[#8b847e]"
              }`}
            >
              <span className="relative">
                <Icon
                  className={`size-[25px] transition-transform duration-300 group-active:scale-90 ${
                    active ? "-translate-y-0.5 scale-110" : ""
                  }`}
                  strokeWidth={active ? 2.4 : 1.7}
                />
                {item.href === "/cart" && count > 0 ? (
                  <span
                    key={count}
                    className="motion-badge-pop absolute -end-2.5 -top-2 grid size-[17px] place-items-center rounded-full bg-brand text-[9px] font-bold text-white ring-2 ring-white"
                  >
                    {count}
                  </span>
                ) : null}
              </span>
              {t(item.label)}
              <span
                className={`absolute -bottom-0.5 h-1 w-1 rounded-full bg-brand transition-all duration-300 ${
                  active ? "scale-100 opacity-100" : "scale-0 opacity-0"
                }`}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
