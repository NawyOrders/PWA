"use client";

import Image from "next/image";
import Link from "next/link";
import { bypassImageOptimizer } from "@/lib/tenant-menu";
import { AlertTriangle, Minus, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers";
import { itemsLabel } from "@/lib/plural";
import { CartSummary } from "@/components/cart-summary";
import { CartDiscounts } from "@/components/cart-discounts";
import { CartPointsNudge } from "@/components/cart-points-nudge";
import { CheckoutShell, EmptyState, MobilePageHeader } from "@/components/ui";
import { formatPrice } from "@/lib/data";

// One cart line: the picture, what it is, how many, and what it costs
function CartItem({ lineKey }: { lineKey: string }) {
  const { lines, changeQty, removeLine, t, lang, productById } = useApp();
  const line = lines.find((item) => item.key === lineKey);
  if (!line) return null;
  const product = productById(line.productId);
  if (!product) return null;

  return (
    <article className="flex items-center gap-3 rounded-[26px] bg-white p-3.5 shadow-soft transition duration-300 hover:shadow-pop lg:gap-4 lg:p-4">
      <div className="relative size-24 shrink-0 overflow-hidden rounded-2xl bg-brand-soft/65 lg:size-28">
        <Image
          src={product.image}
          unoptimized={bypassImageOptimizer(product.image)}
          alt={t(product.name)}
          fill
          sizes="112px"
          className="object-cover"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3 className="truncate text-base font-extrabold lg:text-lg">{t(product.name)}</h3>
        <p className="line-2 text-[11px] leading-5 text-muted">{t(product.description)}</p>
        {line.extras?.length ? (
          <p className="text-[10px] font-semibold text-brand">
            {t("الإضافات: ")}
            {line.extras.map((extra) => t(extra)).join(lang === "ar" ? "، " : ", ")}
          </p>
        ) : null}
        {line.note ? (
          <p className="text-[10px] text-muted">
            {t("ملاحظات: ")}
            {line.note}
          </p>
        ) : null}
        {product.isAvailable === false ? (
          <p role="alert" className="flex items-center gap-1 text-[11px] font-bold text-red-600">
            <AlertTriangle className="size-3.5" />
            {t("هذا الصنف غير متاح في الفرع المحدد")}
          </p>
        ) : null}

        <div className="mt-2.5 flex items-end justify-between gap-3">
          <div className="text-start">
            <p className="text-lg font-extrabold text-brand">
              {formatPrice(line.price * line.qty)} {t("جنيه")}
            </p>
            {line.qty > 1 ? (
              <p className="text-[11px] font-semibold text-muted">
                {formatPrice(line.price)} {t("جنيه")}
              </p>
            ) : null}
          </div>

          {/* Quantity: dropping to zero removes the line and lands on the empty state */}
          <div
            className="inline-flex items-center gap-2 rounded-full border border-line/60 bg-cream-50 p-1 ltr:flex-row-reverse"
            role="group"
            aria-label={t("الكمية")}
          >
            <button
              type="button"
              aria-label={t("زيادة الكمية")}
              onClick={() => changeQty(line.key, 1)}
              className="grid size-9 place-items-center rounded-full bg-brand text-brand-contrast shadow-[0_10px_20px_-12px_color-mix(in_srgb,var(--color-brand)_85%,transparent)] transition hover:bg-brand-dark"
            >
              <Plus className="size-4" strokeWidth={2.6} />
            </button>
            <span className="min-w-5 text-center text-base font-extrabold" aria-live="polite">
              {line.qty}
            </span>
            <button
              type="button"
              aria-label={line.qty <= 1 ? t("حذف الصنف") : t("إنقاص الكمية")}
              onClick={() =>
                line.qty <= 1 ? removeLine(line.key) : changeQty(line.key, -1)
              }
              className="grid size-9 place-items-center rounded-full bg-white text-ink shadow-soft transition hover:bg-cream-100"
            >
              {line.qty <= 1 ? (
                <Trash2 className="size-4 text-muted" />
              ) : (
                <Minus className="size-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function CartView() {
  const { lines, count, t, fulfilment: mode, orderNote, setOrderNote } = useApp();

  if (lines.length === 0) {
    return (
      <div>
        <MobilePageHeader title="سلة الطلبات" />
        <div className="shell pb-7 lg:py-12">
          <EmptyState
            title="سلتك فاضية"
            description="لسه مضفتش حاجة، اختار طبقك المفضل من القائمة وابدأ طلبك."
          />
        </div>
      </div>
    );
  }

  return (
    <CheckoutShell
      activeStep={0}
      title="سلة الطلبات"
      subtitle="راجع طلبك، وعدّل الكمية قبل ما تكمل."
      backHref="/"
      backLabel="الرجوع للرئيسية"
      breadcrumb={[{ label: "الرئيسية", href: "/" }, { label: "السلة" }]}
      mobileTitle="سلة الطلبات"
      main={
        <>
          {/* How many, and the way back to the menu */}
          <section className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold">{t("طلبك ({items})", { items: itemsLabel(count, t) })}</h2>
            <Link
              href="/categories"
              className="text-xs font-bold text-brand transition hover:text-brand-dark"
            >
              {t("أضف المزيد")} +
            </Link>
          </section>

          <div className="motion-stagger space-y-3">
            {lines.map((line) => (
              <CartItem key={line.key} lineKey={line.key} />
            ))}
          </div>

          <CartPointsNudge />

          <CartDiscounts />

          <div className="card p-4 motion-rise lg:p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              {t("ملاحظات على الطلب")}
              <span className="rounded-full bg-cream-100 px-2 py-0.5 text-[9px] font-semibold text-muted">
                {t("اختياري")}
              </span>
            </h2>
            <textarea
              value={orderNote}
              onChange={(event) => setOrderNote(event.target.value.slice(0, 200))}
              rows={2}
              placeholder={t("عندك أي طلب خاص؟ اكتبه هنا...")}
              className="mt-2.5 w-full resize-none rounded-xl border border-line bg-cream-50/70 px-4 py-3 text-xs leading-6 outline-none transition focus:border-brand/40 focus:bg-white"
            />
          </div>

          {/* Mobile: the summary and its CTA come straight after the discounts and notes */}
          <div className="lg:hidden">
            <CartSummary
              ctaLabel="المتابعة لإتمام الطلب"
              ctaHref="/checkout/pickup"
              delivery={mode === "delivery"}
              showCoupon={false}
              showLoyalty={false}
              note="هتراجع بيانات التوصيل والدفع قبل تأكيد الطلب."
            />
          </div>

        </>
      }
      aside={
        <div className="hidden lg:block">
          <CartSummary
            ctaLabel="المتابعة لإتمام الطلب"
            ctaHref="/checkout/pickup"
            delivery={mode === "delivery"}
            showCoupon={false}
            showLoyalty={false}
            note="هتراجع بيانات التوصيل والدفع قبل تأكيد الطلب."
          />
        </div>
      }
    />
  );
}
