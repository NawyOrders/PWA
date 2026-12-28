"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bike, Clock3, MapPin, MapPinPlus, NotebookPen, Pencil, Phone, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/providers";
import { itemsLabel } from "@/lib/plural";
import { CartSummary } from "@/components/cart-summary";
import { LocationPicker } from "@/components/location-picker";
import { Button, CheckoutShell } from "@/components/ui";

export function DeliveryView() {
  const {
    count,
    t,
    lang,
    addresses,
    selectedAddressId,
    setFulfilment,
    deliveryDetails,
    updateDeliveryDetails,
    deliveryFee,
    checkoutQuote,
  } = useApp();
  const [pickerOpen, setPickerOpen] = useState(false);
  const selected = addresses.find((address) => address.id === selectedAddressId) ?? null;
  // The tenant's estimate for this cart, once it has quoted one
  const arrivalWindow = checkoutQuote?.estimatedArrival ?? null;
  const arrival = arrivalWindow
    ? lang === "ar"
      ? `${arrivalWindow.minMinutes} - ${arrivalWindow.maxMinutes} دقيقة`
      : `${arrivalWindow.minMinutes} - ${arrivalWindow.maxMinutes} min`
    : null;
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFulfilment("delivery");
  }, [setFulfilment]);

  return (
    <CheckoutShell
      activeStep={1}
      title="نوصل طلبك لحد عندك"
      subtitle="أكد عنوانك وبيانات التواصل قبل ما تكمل للدفع."
      backHref="/cart"
      backLabel="الرجوع للسلة"
      breadcrumb={[
        { label: "الرئيسية", href: "/" },
        { label: "السلة", href: "/cart" },
        { label: "بيانات التوصيل" },
      ]}
      mobileTitle="بيانات التوصيل"
      main={
        <>
          <div className="card p-4 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-extrabold lg:text-lg">
                <MapPin className="size-5 text-brand" />
                {t("عنوان التوصيل")}
              </h2>
              <div className="flex items-center gap-3">
                {addresses.length > 0 ? (
                  <Link
                    href="/addresses"
                    className="text-[11px] font-bold text-ink/70 underline-offset-4 transition hover:text-brand hover:underline"
                  >
                    {t("العناوين المحفوظة")}
                  </Link>
                ) : null}
                {/* With no address yet the card below carries the one action there is */}
                {selected ? (
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="flex items-center gap-1 text-[11px] font-bold text-brand transition hover:text-brand-dark"
                  >
                    <Pencil className="size-3.5" />
                    {t("تغيير العنوان")}
                  </button>
                ) : null}
              </div>
            </div>

            {selected ? (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand-soft/35 p-4">
                <span className="mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2 border-brand">
                  <span className="size-2 rounded-full bg-brand" />
                </span>
                <div className="flex-1 text-start">
                  <p className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-ink">{t(selected.title)}</span>
                    <span className="text-[10px] text-muted">{t("العنوان المحدد")}</span>
                  </p>
                  <p className="mt-2 text-sm font-extrabold lg:text-base">{t(selected.area)}</p>
                  <p className="mt-1 text-[11px] leading-5 text-muted">{t(selected.detail)}</p>
                </div>
              </div>
            ) : (
              // No address on the account yet: the card is the way to add one, and
              // it becomes the address the moment the picker saves it
              <div
                data-testid="no-address"
                className="mt-4 rounded-2xl border border-dashed border-brand/45 bg-brand-soft/30 px-4 py-5 text-center"
              >
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-white text-brand shadow-soft">
                  <MapPinPlus className="size-6" strokeWidth={1.8} />
                </span>
                <p className="mt-3 text-sm font-extrabold">{t("لسه مفيش عنوان توصيل")}</p>
                <p className="mx-auto mt-1 max-w-[22rem] text-[11px] leading-5 text-muted">
                  {t("حدد عنوانك على الخريطة مرة واحدة، وهنحفظه لك للمرات الجاية.")}
                </p>
                <Button size="md" className="mt-4 w-full sm:w-auto sm:px-7" onClick={() => setPickerOpen(true)}>
                  <MapPinPlus className="size-4" />
                  {t("أضف عنوان التوصيل")}
                </Button>
              </div>
            )}

            {/* The building, floor and flat belong to an address: no address, no fields */}
            {selected ? (
            <div className="motion-stagger mt-4 grid grid-cols-3 gap-2.5 lg:gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold text-muted">{t("رقم العمارة")}</span>
                <input
                  value={deliveryDetails.building}
                  onChange={(event) => updateDeliveryDetails({ building: event.target.value })}
                  className="field h-11 px-3 py-0 text-sm font-bold"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold text-muted">{t("الدور")}</span>
                <input
                  value={deliveryDetails.floor}
                  onChange={(event) => updateDeliveryDetails({ floor: event.target.value })}
                  className="field h-11 px-3 py-0 text-sm font-bold"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold text-muted">{t("رقم الشقة")}</span>
                <input
                  value={deliveryDetails.apartment}
                  onChange={(event) => updateDeliveryDetails({ apartment: event.target.value })}
                  className="field h-11 px-3 py-0 text-sm font-bold"
                />
              </label>
            </div>
            ) : null}
          </div>

          <div className="card p-4 lg:p-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold lg:text-lg">
                <Phone className="size-5 text-brand" />
                {t("بيانات التواصل")}
              </h2>
              <button
                type="button"
                onClick={() => {
                  nameRef.current?.focus();
                  nameRef.current?.select();
                }}
                className="flex items-center gap-1 text-[11px] font-bold text-brand"
              >
                <Pencil className="size-3.5" />
                {t("تعديل")}
              </button>
            </div>

            <div className="motion-stagger mt-4 grid gap-2.5 sm:grid-cols-2 lg:gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold text-muted">{t("اسم المستلم")}</span>
                <input
                  ref={nameRef}
                  value={deliveryDetails.name}
                  onChange={(event) => updateDeliveryDetails({ name: event.target.value })}
                  className="field h-11 px-3 py-0 text-sm font-bold"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold text-muted">{t("رقم الموبايل")}</span>
                <input
                  value={deliveryDetails.phone}
                  onChange={(event) => updateDeliveryDetails({ phone: event.target.value })}
                  inputMode="tel"
                  dir="ltr"
                  className="field h-11 px-3 py-0 text-start text-sm font-bold"
                />
              </label>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-muted">
              <ShieldCheck className="size-3.5 text-success" />
              {t("مندوب التوصيل هيتواصل معاك على الرقم ده عند وصول الطلب.")}
            </p>
          </div>

          <div className="card p-4 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-extrabold lg:text-lg">
                <NotebookPen className="size-5 text-brand" />
                {t("تعليمات التوصيل")}
                <span className="rounded-full bg-cream-100 px-2 py-0.5 text-[9px] font-semibold text-muted">{t("اختياري")}</span>
              </h2>
              <Link
                href="/checkout/pickup"
                className="flex items-center gap-1 text-[11px] font-bold text-brand transition hover:text-brand-dark"
              >
                <Bike className="size-3.5" />
                {t("تغيير طريقة الاستلام")}
              </Link>
            </div>
            <textarea
              value={deliveryDetails.instructions}
              onChange={(event) => updateDeliveryDetails({ instructions: event.target.value })}
              placeholder={t("مثال: من غير بصل، والصوص على جنب...")}
              rows={3}
              className="mt-3 w-full resize-none rounded-xl border border-line bg-cream-50 px-4 py-3 text-xs leading-6 outline-none transition focus:border-brand/40"
            />
          </div>

          <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-[11px] font-semibold lg:px-5">
            <span className="flex items-center gap-2 text-muted">
              <Clock3 className="size-4 text-brand" />
              {/* The server's own window; a screen without a quote says nothing */}
              {arrival
                ? `${t("وقت التوصيل المتوقع")}: ${arrival}`
                : t("وقت التوصيل المتوقع")}
            </span>
            <span className="flex items-center gap-2 text-muted">
              <Bike className="size-4 text-brand" />
              {t("رسوم التوصيل")}:{" "}
              {deliveryFee === null ? t("تُحدد حسب العنوان") : `${deliveryFee} ${t("جنيه")}`} —{" "}
              {itemsLabel(count, t)}
            </span>
          </div>

          <LocationPicker open={pickerOpen} onClose={() => setPickerOpen(false)} />
        </>
      }
      aside={
        <CartSummary
          showCoupon={false}
          showLoyalty
          ctaLabel="المتابعة للدفع"
          ctaHref="/checkout/payment"
          ctaDisabled={!selected}
          note={
            selected
              ? "هتختار طريقة الدفع في الخطوة الجاية."
              : "ضيف عنوان التوصيل الأول عشان تكمل للدفع."
          }
        />
      }
    />
  );
}
