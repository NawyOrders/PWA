"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Gift, Loader2, Star, Ticket } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/providers";
import { Button, EmptyState, MobilePageHeader } from "@/components/ui";
import { formatPrice } from "@/lib/data";
import { REWARD_TYPE_LABEL, rewardTermsText } from "@/lib/loyalty-copy";
import {
  localized,
  loyaltyApi,
  loyaltyErrorMessage,
  safeImageUrl,
  type RewardCard,
} from "@/lib/loyalty";
import { bypassImageOptimizer } from "@/lib/tenant-menu";
import { idempotencyKey } from "@/lib/tenant-orders";

/**
 * One catalog reward: what it is, what it costs, and whether this balance can
 * take it. The card never offers what the API's own balance cannot cover.
 */
export function RewardCatalogCard({
  reward,
  balance,
  busy,
  onRedeem,
}: {
  reward: RewardCard;
  balance: number | null;
  busy: boolean;
  onRedeem: (reward: RewardCard) => void;
}) {
  const { lang, t } = useApp();
  const image = safeImageUrl(reward.imageUrl);
  const shortfall = balance == null ? null : Math.max(0, reward.pointsCost - balance);
  const capped = reward.isCustomerLimitReached;
  const locked = capped || shortfall == null || shortfall > 0;
  const terms = rewardTermsText(reward, t);

  return (
    <li className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-stretch sm:gap-4 sm:p-4">
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[1rem] bg-cream-100 sm:aspect-square sm:w-28">
        {image ? (
          <Image src={image} alt="" fill sizes="(max-width: 640px) 100vw, 112px" className="object-cover" unoptimized={bypassImageOptimizer(image)} />
        ) : (
          <span className="grid h-full w-full place-items-center text-brand/45">
            <Gift className="size-8" strokeWidth={1.6} />
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col text-start">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand">
            {t(REWARD_TYPE_LABEL[reward.rewardType])}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-extrabold text-cocoa">
            <Star className="size-3 fill-gold text-gold" strokeWidth={0} />
            {t("{points} نقطة", { points: reward.pointsCost })}
          </span>
        </div>

        <h3 className="mt-1.5 text-sm font-extrabold">{localized(lang, reward.titleAr, reward.titleEn)}</h3>
        <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted">
          {localized(lang, reward.descriptionAr, reward.descriptionEn) || t("مكافأة من برنامج النقاط")}
        </p>
        {terms ? <p className="mt-1 text-[10px] font-semibold text-muted">{terms}</p> : null}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <span className={`text-[11px] font-extrabold ${locked ? "text-muted" : "text-success"}`}>
            {capped
              ? t("وصلت للحد الأقصى")
              : locked
                ? t("باقي {points} نقطة", { points: shortfall ?? reward.pointsNeeded })
                : t("متاحة للاستبدال الآن")}
          </span>
          <button
            type="button"
            disabled={busy || locked}
            onClick={() => onRedeem(reward)}
            className={`h-10 rounded-full px-5 text-[11px] font-extrabold transition ${
              locked ? "bg-cream-100 text-muted" : "motion-press bg-brand text-white hover:bg-brand-dark disabled:opacity-60"
            }`}
          >
            {busy ? t("جارٍ الاستبدال") : locked ? t("غير متاح بعد") : t("استبدل الآن")}
          </button>
        </div>
      </div>
    </li>
  );
}

/** The full catalog: GET /api/v1/loyalty/rewards with cursor pagination. */
export function LoyaltyRewardsView() {
  const { authFetch, loyaltyEnabled, loyaltyDashboard, ready, lang, t, toast, refreshLoyalty } = useApp();
  const [items, setItems] = useState<RewardCard[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState(false);
  // One key per redeem intent: a retry of the same tap re-sends it
  const redeemKey = useRef<{ rewardId: string; key: string } | null>(null);
  const run = useRef(0);

  const load = useCallback(
    async (nextCursor: string | null) => {
      const current = ++run.current;
      if (!nextCursor) setLoading(true);
      try {
        const page = await loyaltyApi.rewards(authFetch, nextCursor);
        if (current !== run.current) return;
        setItems((previous) => (nextCursor ? [...previous, ...page.items] : page.items));
        // The catalog's own balance is what the locks are drawn from
        setBalance(Number.isFinite(page.currentPointsBalance) ? page.currentPointsBalance : null);
        setCursor(page.hasMore ? page.nextCursor : null);
        setMore(page.hasMore && Boolean(page.nextCursor));
        setFailed(false);
      } catch {
        if (current !== run.current) return;
        if (!nextCursor) setFailed(true);
      } finally {
        if (current === run.current) setLoading(false);
      }
    },
    [authFetch],
  );

  useEffect(() => {
    if (!ready || !loyaltyEnabled) {
      setLoading(false);
      return;
    }
    void load(null);
  }, [load, loyaltyEnabled, ready]);

  const redeem = async (reward: RewardCard) => {
    if (redeemingId) return;
    if (balance == null) {
      toast(t("مش قادرين نتأكد من رصيد نقاطك دلوقتي، جرّب تحدّث الصفحة"), "error");
      return;
    }
    if (reward.pointsCost > balance) {
      toast(t("رصيدك مش كافي للمكافأة دي، ناقصك {points} نقطة", { points: reward.pointsCost - balance }), "error");
      return;
    }
    if (!redeemKey.current || redeemKey.current.rewardId !== reward.id) {
      redeemKey.current = { rewardId: reward.id, key: idempotencyKey() };
    }
    setRedeemingId(reward.id);
    try {
      const result = await loyaltyApi.redeem(authFetch, reward.id, redeemKey.current.key);
      redeemKey.current = null;
      setRedeemed(true);
      toast(t("تم الاستبدال، القسيمة في قسائمي"), "info");
      // The spend moved the balance everywhere: one refresh, then re-read the locks
      if (result?.remainingPointsBalance != null && Number.isFinite(result.remainingPointsBalance)) {
        setBalance(result.remainingPointsBalance);
      }
      await refreshLoyalty();
    } catch (error) {
      toast(t(loyaltyErrorMessage(error)), "error");
    } finally {
      setRedeemingId(null);
    }
  };

  const perPoint = loyaltyDashboard?.currencyValuePerPoint ?? null;
  const value = balance != null && perPoint != null ? balance * perPoint : null;

  return (
    <div className="pb-10">
      <MobilePageHeader title="كل المكافآت" backHref="/loyalty" />
      <div className="shell px-4 lg:px-0">
        <div className="mx-auto max-w-[860px]">
          <div className="hidden lg:block">
            <h1 className="mt-6 text-[28px] font-extrabold">{t("كل المكافآت")}</h1>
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
              <section className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[linear-gradient(155deg,var(--color-brand)_0%,var(--color-brand-dark)_100%)] px-4 py-3.5 text-brand-contrast">
                <div className="text-start">
                  <p className="text-[11px] font-semibold text-brand-contrast/80">{t("رصيدك الحالي")}</p>
                  <p className="mt-0.5 text-2xl font-extrabold" data-testid="catalog-balance">
                    {balance != null ? t("{points} نقطة", { points: balance }) : t("—")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {value != null ? (
                    <span className="text-[11px] font-bold text-brand-contrast/85">
                      {t("تعادل {amount} ج.م", { amount: formatPrice(value) })}
                    </span>
                  ) : null}
                  <Link
                    href="/loyalty/redemptions"
                    className="flex h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-[11px] font-extrabold"
                  >
                    <Ticket className="size-3.5" />
                    {t("قسائمي")}
                  </Link>
                </div>
              </section>

              {redeemed ? (
                <Link
                  href="/loyalty/redemptions"
                  className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-success-soft px-3.5 py-2.5 text-[11px] font-extrabold text-success"
                >
                  {t("القسيمة في قسائمي، استخدمها في السلة")}
                  <ChevronLeft className="size-3.5 ltr:rotate-180" />
                </Link>
              ) : null}

              {loading ? (
                <p role="status" className="mt-10 flex items-center justify-center gap-2 text-sm text-muted">
                  <Loader2 className="size-4 animate-spin" />
                  {t("جارٍ التحميل")}
                </p>
              ) : failed ? (
                <div role="alert" className="card mt-4 p-6 text-center">
                  <p className="text-sm font-bold">{t("تعذر تحميل المكافآت")}</p>
                  <Button size="sm" className="mt-3" onClick={() => void load(null)}>
                    {t("إعادة المحاولة")}
                  </Button>
                </div>
              ) : items.length === 0 ? (
                <p className="card mt-4 p-8 text-center text-sm text-muted">{t("مفيش مكافآت متاحة دلوقتي")}</p>
              ) : (
                <ul className="motion-stagger mt-3 space-y-3">
                  {items.map((reward) => (
                    <RewardCatalogCard
                      key={reward.id}
                      reward={reward}
                      balance={balance}
                      busy={redeemingId === reward.id}
                      onRedeem={(item) => void redeem(item)}
                    />
                  ))}
                </ul>
              )}

              {more ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await load(cursor);
                    setBusy(false);
                  }}
                  className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-soft text-xs font-bold text-brand disabled:opacity-60"
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                  {t("عرض المزيد")}
                </button>
              ) : null}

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
