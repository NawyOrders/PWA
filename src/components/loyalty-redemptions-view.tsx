"use client";

import Link from "next/link";
import { ChevronLeft, Loader2, RotateCcw, ShieldCheck, ShoppingBag, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/providers";
import { Button, EmptyState, MobilePageHeader } from "@/components/ui";
import { formatPrice } from "@/lib/data";
import { daysLeft, REDEMPTION_STATUS_LABEL, voucherValueText } from "@/lib/loyalty-copy";
import {
  localized,
  loyaltyApi,
  type Redemption,
  type RedemptionStatus,
} from "@/lib/loyalty";

const STATUSES: readonly RedemptionStatus[] = ["Available", "AppliedToOrder", "Consumed", "Refunded"];

/** One claimed voucher, described by the status the server reports for it. */
export function VoucherWalletCard({ voucher }: { voucher: Redemption }) {
  const { lang, t } = useApp();
  const left = daysLeft(voucher.expiresAtUtc);
  const value = voucherValueText(voucher, t, lang);
  const terms: string[] = [];
  if (voucher.minOrderSubTotal != null && voucher.minOrderSubTotal > 0) {
    terms.push(t("حد أدنى {amount} ج.م", { amount: formatPrice(voucher.minOrderSubTotal) }));
  }
  if (voucher.expiresAtUtc) {
    terms.push(left != null && left > 0 ? t("تنتهي خلال {days} يوم", { days: left }) : t("انتهت صلاحيتها"));
  } else {
    terms.push(t("بدون تاريخ انتهاء"));
  }
  // What the server says the voucher actually took off the order it was used on
  const appliedAmount =
    voucher.appliedDiscountAmount != null && voucher.appliedDiscountAmount > 0
      ? formatPrice(voucher.appliedDiscountAmount)
      : null;

  return (
    <li className="card p-3.5" data-testid={`voucher-${voucher.status}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          {voucher.status === "Refunded" ? (
            <RotateCcw className="size-4" />
          ) : voucher.status === "Consumed" ? (
            <ShieldCheck className="size-4" />
          ) : (
            <Ticket className="size-4" />
          )}
        </span>
        <div className="min-w-0 flex-1 text-start">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 truncate text-sm font-extrabold">{localized(lang, voucher.titleAr, voucher.titleEn)}</p>
            <span className="shrink-0 text-[11px] font-extrabold text-brand">{value}</span>
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-muted">
            {voucher.status === "AppliedToOrder" ? t("مطبّقة على طلبك") : t(REDEMPTION_STATUS_LABEL[voucher.status])}
            {" · "}
            {t("{points} نقطة", { points: voucher.pointsSpent })}
          </p>
          {appliedAmount ? (
            <p className="mt-0.5 text-[11px] font-extrabold text-success" data-testid="voucher-applied-amount">
              {t("خصمت {amount} ج.م من الطلب", { amount: appliedAmount })}
            </p>
          ) : null}
          <p className="mt-0.5 text-[10px] font-semibold text-muted">{terms.join(" · ")}</p>

          {voucher.status === "Available" ? (
            <Link
              href="/cart"
              className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-[11px] font-extrabold text-white"
            >
              <ShoppingBag className="size-3.5" />
              {t("استخدم في السلة الآن")}
            </Link>
          ) : voucher.status === "Refunded" ? (
            <p className="mt-1.5 text-[10px] font-extrabold text-success">
              {t("تم استرجاع {points} نقطة لمحفظتك تلقائياً", { points: voucher.pointsSpent })}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/**
 * The claimed-vouchers wallet: GET /api/v1/loyalty/redemptions?status= for each
 * status, so the tabs can count what they hold before anything is opened.
 */
export function LoyaltyRedemptionsView() {
  const { authFetch, loyaltyEnabled, ready, t } = useApp();
  const [active, setActive] = useState<RedemptionStatus>("Available");
  const [lists, setLists] = useState<Record<RedemptionStatus, Redemption[] | null>>({
    Available: null,
    AppliedToOrder: null,
    Consumed: null,
    Refunded: null,
  });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const results = await Promise.all(
      STATUSES.map((status) =>
        loyaltyApi
          .redemptions(authFetch, status)
          .then((list) => [status, list] as const)
          .catch(() => [status, null] as const),
      ),
    );
    const next = { Available: null, AppliedToOrder: null, Consumed: null, Refunded: null } as Record<
      RedemptionStatus,
      Redemption[] | null
    >;
    for (const [status, list] of results) next[status] = list;
    setLists(next);
    setFailed(STATUSES.every((status) => next[status] === null));
    setLoading(false);
  }, [authFetch]);

  useEffect(() => {
    if (!ready || !loyaltyEnabled) {
      setLoading(false);
      return;
    }
    void load();
  }, [load, loyaltyEnabled, ready]);

  const shown = lists[active] ?? [];

  return (
    <div className="pb-10">
      <MobilePageHeader title="قسائمي" backHref="/loyalty" />
      <div className="shell px-4 lg:px-0">
        <div className="mx-auto max-w-[720px]">
          <div className="hidden lg:block">
            <h1 className="mt-6 text-[28px] font-extrabold">{t("قسائمي")}</h1>
            <p className="mt-1 text-xs text-muted">{t("برنامج الولاء")}</p>
          </div>

          {ready && !loyaltyEnabled ? (
            <div className="mt-6">
              <EmptyState
                title="برنامج النقاط مش متاح دلوقتي"
                description="المطعم مفعّلش برنامج النقاط لسه."
                ctaLabel="الرئيسية"
                ctaHref="/"
              />
            </div>
          ) : (
            <>
              <div role="tablist" aria-label={t("حالة القسائم")} className="mt-5 flex gap-2 overflow-x-auto pb-1">
                {STATUSES.map((status) => {
                  const count = lists[status]?.length ?? null;
                  const selected = active === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActive(status)}
                      className={`h-9 shrink-0 rounded-full px-3.5 text-[11px] font-extrabold transition ${
                        selected ? "bg-brand text-white" : "bg-brand-soft text-brand"
                      }`}
                    >
                      {t(REDEMPTION_STATUS_LABEL[status])}
                      {count != null ? ` (${count})` : ""}
                    </button>
                  );
                })}
              </div>

              {loading ? (
                <p role="status" className="mt-10 flex items-center justify-center gap-2 text-sm text-muted">
                  <Loader2 className="size-4 animate-spin" />
                  {t("جارٍ التحميل")}
                </p>
              ) : failed ? (
                <div role="alert" className="card mt-4 p-6 text-center">
                  <p className="text-sm font-bold">{t("تعذر تحميل القسائم")}</p>
                  <Button size="sm" className="mt-3" onClick={() => void load()}>
                    {t("إعادة المحاولة")}
                  </Button>
                </div>
              ) : shown.length === 0 ? (
                <p className="card mt-4 p-8 text-center text-sm text-muted">
                  {t("مفيش قسائم في الحالة دي")}
                </p>
              ) : (
                <ul className="motion-stagger mt-3 space-y-2.5">
                  {shown.map((voucher) => (
                    <VoucherWalletCard key={voucher.id} voucher={voucher} />
                  ))}
                </ul>
              )}

              <Link href="/loyalty" className="mt-4 flex items-center justify-center gap-1 text-[11px] font-bold text-muted">
                <ChevronLeft className="size-3.5 ltr:rotate-180" />
                {t("نقاطي والمكافآت")}
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
