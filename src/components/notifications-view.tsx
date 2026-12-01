"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  Copy,
  Gift,
  Megaphone,
  TicketPercent,
  Truck,
  Wallet,
} from "lucide-react";
import { useApp } from "@/components/providers";
import {
  useNotifications,
  type NotificationCategoryFilter,
} from "@/components/notifications-provider";
import { MobilePageHeader } from "@/components/ui";
import { loginHref } from "@/lib/routes";
import { authTransport } from "@/lib/api";
import {
  notificationText,
  type CustomerNotificationItem,
} from "@/lib/tenant-notifications";

const categoryTabs: { id: NotificationCategoryFilter; label: string }[] = [
  { id: "ALL", label: "الكل" },
  { id: "OrderTransaction", label: "الطلبات" },
  { id: "PaymentTransaction", label: "الدفع" },
  { id: "OfferCampaign", label: "العروض" },
  { id: "LoyaltyAndStreak", label: "الولاء" },
];

function categoryIcon(item: CustomerNotificationItem) {
  switch (item.category) {
    case "OrderTransaction":
      return Truck;
    case "PaymentTransaction":
      return Wallet;
    case "OfferCampaign":
      return item.type === "PromoCouponLaunched" ? TicketPercent : Megaphone;
    case "LoyaltyAndStreak":
      return Gift;
  }
}

function dayGroup(item: CustomerNotificationItem): "today" | "yesterday" | "earlier" {
  const created = new Date(item.createdAtUtc);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86_400_000);
  if (created >= startOfToday) return "today";
  if (created >= startOfYesterday) return "yesterday";
  return "earlier";
}

const groupLabels = { today: "اليوم", yesterday: "أمس", earlier: "سابق" } as const;

function timeLabel(item: CustomerNotificationItem, lang: "ar" | "en"): string {
  const created = new Date(item.createdAtUtc);
  if (Number.isNaN(created.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en", {
    hour: "numeric",
    minute: "2-digit",
    ...(dayGroup(item) === "earlier"
      ? { day: "numeric", month: "short" }
      : {}),
  }).format(created);
}

function NotificationCard({ item }: { item: CustomerNotificationItem }) {
  const router = useRouter();
  const { t, lang, toast } = useApp();
  const { markRead } = useNotifications();
  const Icon = categoryIcon(item);
  const text = notificationText(item, lang);
  const couponCode =
    item.type === "PromoCouponLaunched" && item.metadata
      ? String(item.metadata.couponCode ?? "")
      : "";
  const needsProofReupload = item.type === "PaymentProofRejected" && item.actionUrl;

  const open = () => {
    void markRead(item.notificationId);
    if (item.actionUrl) router.push(item.actionUrl);
  };

  const copyCoupon = () => {
    if (!couponCode) return;
    void navigator.clipboard
      ?.writeText(couponCode)
      .then(() => toast(t("تم نسخ الكود"), "info"))
      .catch(() => toast(t("حصل خطأ، حاول تاني"), "error"));
  };

  return (
    <article
      className={`card relative overflow-hidden p-4 transition ${
        item.isRead ? "opacity-75" : ""
      }`}
    >
      {!item.isRead ? (
        <span className="absolute end-3 top-3 size-2.5 rounded-full bg-brand" aria-hidden />
      ) : null}
      <button
        type="button"
        onClick={open}
        className="flex w-full items-start gap-3 text-start"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Icon className="size-5" strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold leading-6">{text.title}</span>
          <span className="mt-0.5 block text-xs leading-5 text-muted">{text.body}</span>
          <span className="mt-1.5 block text-[11px] font-semibold text-muted/70">
            {timeLabel(item, lang)}
          </span>
        </span>
      </button>

      {item.imageUrl ? (
        <button type="button" onClick={open} className="mt-3 block w-full">
          <Image
            src={item.imageUrl}
            alt=""
            width={640}
            height={240}
            unoptimized
            className="h-32 w-full rounded-2xl object-cover"
          />
        </button>
      ) : null}

      {couponCode ? (
        <button
          type="button"
          onClick={copyCoupon}
          className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand-soft px-4 py-2 text-xs font-extrabold text-brand transition hover:bg-brand/15"
        >
          <Copy className="size-3.5" />
          <span dir="ltr">{couponCode}</span>
          <span>{t("نسخ الكود")}</span>
        </button>
      ) : null}

      {needsProofReupload ? (
        <button
          type="button"
          onClick={open}
          className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-xs font-extrabold text-white transition hover:bg-brand-dark"
        >
          {t("إعادة رفع إيصال الدفع")}
        </button>
      ) : null}
    </article>
  );
}

export function NotificationsView() {
  const { t, lang, loggedIn } = useApp();
  // The demo build has no backend to notify from; only a live tenant does
  const liveTransport = authTransport() === "live";
  const {
    live,
    items,
    unreadCount,
    loading,
    loadingMore,
    hasMore,
    error,
    category,
    setCategory,
    unreadOnly,
    setUnreadOnly,
    reload,
    loadMore,
    markAllRead,
    pushState,
    enablePush,
  } = useNotifications();

  const groups = useMemo(() => {
    const ordered: { key: keyof typeof groupLabels; items: CustomerNotificationItem[] }[] = [
      { key: "today", items: [] },
      { key: "yesterday", items: [] },
      { key: "earlier", items: [] },
    ];
    for (const item of items) {
      ordered.find((group) => group.key === dayGroup(item))?.items.push(item);
    }
    return ordered.filter((group) => group.items.length > 0);
  }, [items]);

  const emptyCard = (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Bell className="size-6" strokeWidth={1.6} />
      </span>
      <p className="mt-4 text-sm font-bold">{t("مفيش إشعارات جديدة")}</p>
      <p className="mt-2 text-xs text-muted">
        {t("هنبلغك أول ما يوصلك عرض أو تحديث على طلبك.")}
      </p>
    </div>
  );

  return (
    <div className="pb-10">
      <MobilePageHeader title="الإشعارات" backHref="/" />

      <div className="shell">
        <div className="mx-auto max-w-3xl">
          <div className="hidden items-center justify-between lg:flex lg:pt-8">
            <h1 className="text-start text-[32px] font-extrabold">{t("الإشعارات")}</h1>
            <Link
              href="/"
              className="flex items-center gap-1.5 text-sm font-bold text-brand transition hover:text-brand-dark"
            >
              {t("العودة للرئيسية")}
              <ChevronLeft className="size-4 ltr:rotate-180" />
            </Link>
          </div>

          <div className="mt-6 space-y-4 px-4 lg:px-0">
            {!liveTransport ? (
              emptyCard
            ) : !loggedIn ? (
              <div className="card flex flex-col items-center px-6 py-12 text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <Bell className="size-6" strokeWidth={1.6} />
                </span>
                <p className="mt-4 text-sm font-bold">
                  {t("سجّل الدخول عشان تشوف إشعاراتك")}
                </p>
                <Link
                  href={loginHref("/notifications")}
                  className="mt-4 rounded-full bg-brand px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-brand-dark"
                >
                  {t("تسجيل الدخول")}
                </Link>
              </div>
            ) : !live ? (
              emptyCard
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {categoryTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategory(tab.id)}
                      className={`h-9 rounded-full px-4 text-xs font-extrabold transition ${
                        category === tab.id
                          ? "bg-brand text-white"
                          : "bg-white text-ink shadow-soft hover:text-brand"
                      }`}
                    >
                      {t(tab.label)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setUnreadOnly(!unreadOnly)}
                    aria-pressed={unreadOnly}
                    className={`h-9 rounded-full px-4 text-xs font-extrabold transition ${
                      unreadOnly
                        ? "bg-brand text-white"
                        : "bg-white text-ink shadow-soft hover:text-brand"
                    }`}
                  >
                    {t("غير المقروءة")}
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-muted">
                    {unreadCount > 0 ? `${unreadCount} · ${t("غير المقروءة")}` : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    {pushState === "prompt" ? (
                      <button
                        type="button"
                        onClick={() => void enablePush()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-4 py-2 text-xs font-extrabold text-brand transition hover:bg-brand/15"
                      >
                        <Bell className="size-3.5" />
                        {t("تفعيل إشعارات المتصفح")}
                      </button>
                    ) : null}
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => void markAllRead()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-ink shadow-soft transition hover:text-brand"
                      >
                        <CheckCheck className="size-3.5" />
                        {t("تحديد الكل كمقروء")}
                      </button>
                    ) : null}
                  </div>
                </div>

                {loading ? (
                  <div className="card px-6 py-12 text-center text-xs font-bold text-muted">
                    {t("جاري التحميل…")}
                  </div>
                ) : error ? (
                  <div className="card flex flex-col items-center px-6 py-12 text-center">
                    <p className="text-sm font-bold">{t("فشل تحميل الإشعارات")}</p>
                    <button
                      type="button"
                      onClick={reload}
                      className="mt-4 rounded-full bg-brand px-6 py-2.5 text-xs font-extrabold text-white transition hover:bg-brand-dark"
                    >
                      {t("حاول مرة أخرى")}
                    </button>
                  </div>
                ) : items.length === 0 ? (
                  emptyCard
                ) : (
                  <>
                    {groups.map((group) => (
                      <section key={group.key}>
                        <h2 className="mb-2 text-xs font-extrabold text-muted">
                          {t(groupLabels[group.key])}
                        </h2>
                        <div className="space-y-3">
                          {group.items.map((item) => (
                            <NotificationCard key={item.notificationId} item={item} />
                          ))}
                        </div>
                      </section>
                    ))}
                    {hasMore ? (
                      <button
                        type="button"
                        onClick={loadMore}
                        disabled={loadingMore}
                        className="w-full rounded-full bg-white py-3 text-xs font-extrabold text-ink shadow-soft transition hover:text-brand disabled:opacity-60"
                      >
                        {loadingMore ? t("جاري التحميل…") : t("تحميل المزيد")}
                      </button>
                    ) : null}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
