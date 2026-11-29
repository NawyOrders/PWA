"use client";

import { Coins, Copy, Gift, Loader2, Ticket } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/providers";
import { EmptyState, MobilePageHeader } from "@/components/ui";
import {
  loyaltyApi,
  loyaltyErrorMessage,
  localized,
  safeImageUrl,
  TRANSACTION_DIRECTIONS,
  type LoyaltyDashboard,
  type LoyaltyTransaction,
  type Redemption,
  type RewardCard,
  type TransactionDirection,
} from "@/lib/loyalty";
import { idempotencyKey } from "@/lib/tenant-orders";

type Tab = "home" | "rewards" | "vouchers" | "history";
const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "نقاطي" },
  { id: "rewards", label: "المكافآت" },
  { id: "vouchers", label: "قسائمي" },
  { id: "history", label: "السجل" },
];

const DIRECTION_LABEL: Record<"ALL" | TransactionDirection, string> = {
  ALL: "الكل",
  Credit: "مكتسبة",
  Debit: "مستخدمة",
};

function formatDate(iso: string | null | undefined, lang: "ar" | "en"): string {
  const time = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(time)) return "";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(time));
}

function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const value = Math.min(100, Math.max(0, Number(percent) || 0));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-brand" style={{ width: `${value}%` }} />
    </div>
  );
}

function RewardItem({ reward, onRedeem, busy }: { reward: RewardCard; onRedeem: (reward: RewardCard) => void; busy: boolean }) {
  const { lang, t } = useApp();
  const image = safeImageUrl(reward.imageUrl);
  const disabled = busy || !reward.isUnlocked || reward.isCustomerLimitReached;
  return (
    <li className="card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="size-14 rounded-xl object-cover" />
        ) : (
          <span className="grid size-14 place-items-center rounded-xl bg-brand-soft text-brand"><Gift className="size-6" /></span>
        )}
        <div className="min-w-0 flex-1 text-start">
          <h3 className="text-sm font-extrabold">{localized(lang, reward.titleAr, reward.titleEn)}</h3>
          {reward.descriptionAr || reward.descriptionEn ? (
            <p className="mt-1 text-xs leading-5 text-muted">{localized(lang, reward.descriptionAr, reward.descriptionEn)}</p>
          ) : null}
          <p className="mt-1 text-xs font-bold text-brand">{t("{points} نقطة", { points: reward.pointsCost })}</p>
        </div>
      </div>
      {!reward.isUnlocked && !reward.isCustomerLimitReached ? (
        <>
          <ProgressBar percent={reward.progressPercentage} label={t("التقدم نحو المكافأة")} />
          <p className="text-[11px] text-muted">{t("ناقصك {points} نقطة", { points: reward.pointsNeeded })}</p>
        </>
      ) : null}
      {reward.isCustomerLimitReached ? <p className="text-[11px] font-bold text-muted">{t("وصلت للحد الأقصى")}</p> : null}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onRedeem(reward)}
        className="motion-press h-10 rounded-full bg-brand text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy ? t("جارٍ الاستبدال") : t("استبدل")}
      </button>
    </li>
  );
}

function VoucherRow({ voucher }: { voucher: Redemption }) {
  const { lang, t } = useApp();
  return (
    <li className="card flex items-center gap-3 p-4">
      <span className="grid size-11 place-items-center rounded-full bg-brand-soft text-brand"><Ticket className="size-5" /></span>
      <div className="min-w-0 flex-1 text-start">
        <h3 className="text-sm font-extrabold">{localized(lang, voucher.titleAr, voucher.titleEn)}</h3>
        <p className="mt-0.5 text-[11px] text-muted">
          {voucher.expiresAtUtc ? t("ينتهي {date}", { date: formatDate(voucher.expiresAtUtc, lang) }) : t("بدون تاريخ انتهاء")}
        </p>
      </div>
    </li>
  );
}

function TransactionRow({ tx }: { tx: LoyaltyTransaction }) {
  const { lang, t } = useApp();
  const credit = tx.pointsDelta > 0;
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0 text-start">
        <p className="text-sm font-bold">{localized(lang, tx.titleAr, tx.titleEn)}</p>
        <p className="text-[11px] text-muted">
          {formatDate(tx.createdAtUtc, lang)}
          {tx.orderNumber ? ` · #${tx.orderNumber}` : ""}
        </p>
      </div>
      <div className="text-end">
        <p className={`text-sm font-extrabold ${credit ? "text-success" : "text-brand"}`} dir="ltr">
          {credit ? "+" : ""}
          {tx.pointsDelta}
        </p>
        <p className="text-[11px] text-muted">{t("الرصيد {points}", { points: tx.balanceAfter })}</p>
      </div>
    </li>
  );
}

export function LoyaltyView() {
  const { authFetch, loyaltyEnabled, ready, lang, t, toast } = useApp();
  const [tab, setTab] = useState<Tab>("home");
  const [dashboard, setDashboard] = useState<LoyaltyDashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rewards, setRewards] = useState<RewardCard[]>([]);
  const [rewardsCursor, setRewardsCursor] = useState<string | null>(null);
  const [rewardsMore, setRewardsMore] = useState(false);
  const [vouchers, setVouchers] = useState<Redemption[]>([]);
  const [direction, setDirection] = useState<"ALL" | TransactionDirection>("ALL");
  const [history, setHistory] = useState<LoyaltyTransaction[]>([]);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [historyMore, setHistoryMore] = useState(false);
  const [moreBusy, setMoreBusy] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  // One key per redeem intent: a retry of the same tap re-sends it, a new reward gets a new one.
  const redeemKey = useRef<{ rewardId: string; key: string } | null>(null);
  // A response that arrives after the filter changed must not overwrite the newer list.
  const historyRun = useRef(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loyaltyApi.dashboard(authFetch);
      setDashboard(data);
      setRewards(data.rewards ?? []);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (ready && loyaltyEnabled) void loadDashboard();
  }, [ready, loyaltyEnabled, loadDashboard]);

  const loadVouchers = useCallback(async () => {
    try {
      setVouchers(await loyaltyApi.redemptions(authFetch, "Available"));
    } catch {
      setVouchers([]);
    }
  }, [authFetch]);

  const loadHistory = useCallback(
    async (cursor: string | null, filter: "ALL" | TransactionDirection) => {
      const run = ++historyRun.current;
      try {
        const page = await loyaltyApi.transactions(authFetch, { cursor, direction: filter });
        if (run !== historyRun.current) return;
        setHistory((current) => (cursor ? [...current, ...page.items] : page.items));
        setHistoryCursor(page.hasMore ? page.nextCursor : null);
        setHistoryMore(page.hasMore && Boolean(page.nextCursor));
      } catch {
        if (run === historyRun.current) toast(t(loyaltyErrorMessage(null)), "error");
      }
    },
    [authFetch, toast, t],
  );

  useEffect(() => {
    if (!dashboard?.isLoyaltyEnabled) return;
    if (tab === "vouchers") void loadVouchers();
    if (tab === "history") void loadHistory(null, direction);
  }, [tab, direction, dashboard?.isLoyaltyEnabled, loadVouchers, loadHistory]);

  const loadMoreRewards = async () => {
    if (moreBusy || !rewardsCursor) return;
    setMoreBusy(true);
    try {
      const page = await loyaltyApi.rewards(authFetch, rewardsCursor);
      setRewards((current) => [...current, ...page.items]);
      setRewardsCursor(page.hasMore ? page.nextCursor : null);
      setRewardsMore(page.hasMore && Boolean(page.nextCursor));
    } catch (error) {
      toast(t(loyaltyErrorMessage(error)), "error");
    } finally {
      setMoreBusy(false);
    }
  };

  const openRewardsTab = async () => {
    setTab("rewards");
    if (rewardsCursor !== null || rewardsMore) return;
    try {
      const page = await loyaltyApi.rewards(authFetch, null);
      if (page.items.length > 0) setRewards(page.items);
      setRewardsCursor(page.hasMore ? page.nextCursor : null);
      setRewardsMore(page.hasMore && Boolean(page.nextCursor));
    } catch {
      /* the dashboard's top rewards stay on screen */
    }
  };

  const redeem = async (reward: RewardCard) => {
    if (redeemingId) return;
    if (!redeemKey.current || redeemKey.current.rewardId !== reward.id) {
      redeemKey.current = { rewardId: reward.id, key: idempotencyKey() };
    }
    setRedeemingId(reward.id);
    try {
      await loyaltyApi.redeem(authFetch, reward.id, redeemKey.current.key);
      redeemKey.current = null;
      toast(t("تم الاستبدال، القسيمة في قسائمي"), "info");
    } catch (error) {
      toast(t(loyaltyErrorMessage(error)), "error");
    } finally {
      setRedeemingId(null);
      // Balance and lock states may have changed on another device too.
      void loadDashboard();
    }
  };

  const copyReferral = async () => {
    if (!dashboard?.referralCode) return;
    try {
      await navigator.clipboard.writeText(dashboard.referralCode);
      toast(t("تم نسخ الكود"), "info");
    } catch {
      toast(t("تعذر النسخ"), "info");
    }
  };

  const header = <MobilePageHeader title="نقاطي والمكافآت" backHref="/profile" />;

  if (ready && !loyaltyEnabled) {
    return (
      <div className="pb-10">
        {header}
        <div className="shell mt-5 px-4 lg:px-0">
          <EmptyState title="برنامج النقاط مش متاح دلوقتي" description="المطعم مفعّلش برنامج النقاط لسه." ctaLabel="الرئيسية" ctaHref="/" />
        </div>
      </div>
    );
  }

  return (
    <div className="pb-10">
      {header}
      <div className="shell px-4 lg:px-0">
        <h1 className="mt-6 hidden text-[32px] font-extrabold lg:block">{t("نقاطي والمكافآت")}</h1>

        {loading && !dashboard ? (
          <p role="status" className="mt-10 flex items-center justify-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" />{t("جارٍ التحميل")}</p>
        ) : failed && !dashboard ? (
          <div role="alert" className="card mt-6 p-6 text-center">
            <p className="text-sm font-bold">{t("تعذر تحميل النقاط")}</p>
            <button type="button" onClick={() => void loadDashboard()} className="mt-3 h-10 rounded-full bg-brand px-5 text-xs font-bold text-white">{t("إعادة المحاولة")}</button>
          </div>
        ) : dashboard && !dashboard.isLoyaltyEnabled ? (
          <div className="mt-5"><EmptyState title="برنامج النقاط مش متاح دلوقتي" description="المطعم وقف برنامج النقاط." ctaLabel="الرئيسية" ctaHref="/" /></div>
        ) : dashboard ? (
          <>
            <section className="card mt-5 flex items-center justify-between gap-4 p-5">
              <div className="text-start">
                <p className="text-xs text-muted">{localized(lang, dashboard.programNameAr, dashboard.programNameEn) || t("رصيدك")}</p>
                <p className="mt-1 flex items-center gap-2 text-3xl font-extrabold text-brand" data-testid="points-balance">
                  <Coins className="size-6" />{dashboard.currentPointsBalance}
                  <span className="text-xs font-bold">{t("نقطة")}</span>
                </p>
                <p className="mt-1 text-[11px] text-muted">{t("تساوي {amount} جنيه", { amount: dashboard.currencyEquivalentAmount })}</p>
                {dashboard.pointsExpireAtUtc ? <p className="mt-1 text-[11px] text-muted">{t("بعض النقاط بتنتهي {date}", { date: formatDate(dashboard.pointsExpireAtUtc, lang) })}</p> : null}
              </div>
              {dashboard.tier?.currentTier ? (
                <div className="text-center">
                  <p className="text-[11px] text-muted">{t("مستواك")}</p>
                  <p className="text-sm font-extrabold">{localized(lang, dashboard.tier.currentTier.nameAr, dashboard.tier.currentTier.nameEn)}</p>
                </div>
              ) : null}
            </section>

            <div role="tablist" aria-label={t("أقسام النقاط")} className="mt-4 flex gap-2 overflow-x-auto">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === item.id}
                  onClick={() => (item.id === "rewards" ? void openRewardsTab() : setTab(item.id))}
                  className={`h-10 shrink-0 rounded-full px-4 text-xs font-bold transition ${tab === item.id ? "bg-brand text-white" : "bg-brand-soft text-brand"}`}
                >
                  {t(item.label)}
                </button>
              ))}
            </div>

            {tab === "home" ? (
              <div className="mt-4 space-y-4">
                {dashboard.nextRewardProgress && !dashboard.nextRewardProgress.allRewardsUnlocked ? (
                  <section className="card p-4 text-start">
                    <p className="text-xs font-bold">{t("المكافأة الجاية: {title}", { title: localized(lang, dashboard.nextRewardProgress.targetTitleAr, dashboard.nextRewardProgress.targetTitleEn) })}</p>
                    <div className="mt-2"><ProgressBar percent={dashboard.nextRewardProgress.progressPercentage} label={t("التقدم نحو المكافأة")} /></div>
                    <p className="mt-1 text-[11px] text-muted">{t("ناقصك {points} نقطة", { points: dashboard.nextRewardProgress.pointsRemaining })}</p>
                  </section>
                ) : null}

                {dashboard.referralCode ? (
                  <section className="card flex items-center justify-between gap-3 p-4">
                    <div className="text-start">
                      <p className="text-xs text-muted">{t("كود الدعوة بتاعك")}</p>
                      <p className="mt-1 text-lg font-extrabold tracking-wider" dir="ltr">{dashboard.referralCode}</p>
                    </div>
                    <button type="button" onClick={() => void copyReferral()} aria-label={t("نسخ الكود")} className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand"><Copy className="size-4" /></button>
                  </section>
                ) : null}

                {dashboard.streak?.isEnabled ? (
                  <section className="card p-4 text-start">
                    <p className="text-xs font-bold">{t("سلسلة الطلبات: {count}", { count: dashboard.streak.currentStreakCount })}</p>
                    {dashboard.streak.nextMilestone ? <p className="mt-1 text-[11px] text-muted">{t("باقي {count} طلب للمكافأة الجاية", { count: dashboard.streak.nextMilestone.ordersRemaining })}</p> : null}
                  </section>
                ) : null}

                {dashboard.howToEarnMethods?.length ? (
                  <section>
                    <h2 className="text-base font-extrabold">{t("اكسب نقاط إزاي")}</h2>
                    <ul className="mt-2 space-y-2">
                      {dashboard.howToEarnMethods.map((method) => (
                        <li key={method.code} className="card p-3 text-start">
                          <p className="text-sm font-bold">{localized(lang, method.titleAr, method.titleEn)}</p>
                          <p className="mt-0.5 text-[11px] leading-5 text-muted">{localized(lang, method.descriptionAr, method.descriptionEn)}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            ) : null}

            {tab === "rewards" ? (
              <div className="mt-4">
                {rewards.length === 0 ? (
                  <p className="card p-6 text-center text-sm text-muted">{t("مفيش مكافآت متاحة دلوقتي")}</p>
                ) : (
                  <ul className="grid gap-3 lg:grid-cols-2">
                    {rewards.map((reward) => (
                      <RewardItem key={reward.id} reward={reward} onRedeem={(r) => void redeem(r)} busy={redeemingId === reward.id} />
                    ))}
                  </ul>
                )}
                {rewardsMore ? (
                  <button type="button" disabled={moreBusy} onClick={() => void loadMoreRewards()} className="mt-4 h-11 w-full rounded-full bg-brand-soft text-xs font-bold text-brand">{t("عرض المزيد")}</button>
                ) : null}
              </div>
            ) : null}

            {tab === "vouchers" ? (
              <div className="mt-4">
                {vouchers.length === 0 ? (
                  <p className="card p-6 text-center text-sm text-muted">{t("مفيش قسائم متاحة")}</p>
                ) : (
                  <ul className="space-y-3">{vouchers.map((voucher) => <VoucherRow key={voucher.id} voucher={voucher} />)}</ul>
                )}
              </div>
            ) : null}

            {tab === "history" ? (
              <div className="mt-4">
                <div className="flex gap-2">
                  {TRANSACTION_DIRECTIONS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={direction === value}
                      onClick={() => { setDirection(value); setHistory([]); setHistoryCursor(null); setHistoryMore(false); }}
                      className={`h-9 rounded-full px-4 text-xs font-bold ${direction === value ? "bg-brand text-white" : "bg-brand-soft text-brand"}`}
                    >
                      {t(DIRECTION_LABEL[value])}
                    </button>
                  ))}
                </div>
                {history.length === 0 ? (
                  <p className="card mt-3 p-6 text-center text-sm text-muted">{t("مفيش عمليات لسه")}</p>
                ) : (
                  <ul className="card mt-3 divide-y divide-line px-4">{history.map((tx) => <TransactionRow key={tx.id} tx={tx} />)}</ul>
                )}
                {historyMore ? (
                  <button type="button" disabled={moreBusy} onClick={async () => { setMoreBusy(true); await loadHistory(historyCursor, direction); setMoreBusy(false); }} className="mt-4 h-11 w-full rounded-full bg-brand-soft text-xs font-bold text-brand">{t("عرض المزيد")}</button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
