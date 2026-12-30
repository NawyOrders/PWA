"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, ShieldCheck, Trash2 } from "lucide-react";
import { LoadingIndicator } from "@/components/loading-indicator";
import { LogoMark } from "@/components/logo";
import { OtpCodeDialog } from "@/components/otp-code-dialog";
import { useApp } from "@/components/providers";
import { Button, MobilePageHeader, buttonStyles } from "@/components/ui";
import {
  ApiError,
  accountDeletionErrorKey,
  confirmAccountDeletion,
  normalizeEgyptianPhone,
  requestAccountDeletion,
  retryBackoffSeconds,
} from "@/lib/api";
import { DELETE_WORD, deletionReasons, deletedData, keptData } from "@/lib/account-deletion";
import { brandingName } from "@/lib/branding";
import { OTP_LENGTH } from "@/lib/otp";
import { RESEND_COOLDOWN_SECONDS, formatCountdown } from "@/lib/otp-clock";
import { clampPhoneInput, isCompletePhone } from "@/lib/phone-input";

const DEFAULT_CODE_SECONDS = 300;

type Challenge = { id: string; phone: string };

// The public account-deletion page Google Play links to: works without signing in
export function DeleteAccountView() {
  const { t, lang, branding, ready, loggedIn, profile, logout } = useApp();
  const storeName = brandingName(branding, lang);

  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState("");
  const [word, setWord] = useState("");
  const [shownCode, setShownCode] = useState<string | null>(null);
  const [codeSeconds, setCodeSeconds] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const busyRef = useRef(false);
  const codeInput = useRef<HTMLInputElement>(null);

  // A signed-in customer deletes their own account, so their number is already known
  useEffect(() => {
    if (ready && loggedIn) setPhone((current) => current || clampPhoneInput(profile.phone));
  }, [loggedIn, profile.phone, ready]);

  useEffect(() => {
    if (codeSeconds <= 0 && cooldown <= 0) return;
    const timer = setTimeout(() => {
      setCodeSeconds((value) => Math.max(0, value - 1));
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [codeSeconds, cooldown]);

  const run = async (action: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(t(accountDeletionErrorKey(cause)));
      const wait = retryBackoffSeconds(cause, RESEND_COOLDOWN_SECONDS);
      if (wait !== null) setCooldown(wait);
      // The code stays valid while an order is in progress, so only a refused code is cleared
      if (cause instanceof ApiError && cause.kind === "validation") setCode("");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const normalized = normalizeEgyptianPhone(phone);
      const result = await requestAccountDeletion(normalized);
      setChallenge({ id: result.challengeId, phone: normalized });
      setCodeSeconds(result.expiresInSeconds || DEFAULT_CODE_SECONDS);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setCode("");
      setShownCode(result.devOtpCode);
      if (!result.devOtpCode) setTimeout(() => codeInput.current?.focus(), 120);
    });

  const onRequest = (event: FormEvent) => {
    event.preventDefault();
    if (isCompletePhone(phone) && cooldown === 0) void sendCode();
  };

  const wordMatches = word.trim().toUpperCase() === DELETE_WORD;
  const canDelete = code.length === OTP_LENGTH && wordMatches && codeSeconds > 0 && !busy;

  const onConfirm = (event: FormEvent) => {
    event.preventDefault();
    if (!challenge || !canDelete) return;
    void run(async () => {
      await confirmAccountDeletion({
        challengeId: challenge.id,
        code,
        confirmation: DELETE_WORD,
        reason,
        reasonDetails: details,
      });
      setDone(true);
      // Only the deleted account is signed out, never another one open in this browser
      if (loggedIn && normalizeEgyptianPhone(profile.phone) === challenge.phone) logout();
    });
  };

  const changePhone = () => {
    setChallenge(null);
    setCode("");
    setWord("");
    setError("");
    setCodeSeconds(0);
    setShownCode(null);
  };

  const errorMessage = error ? (
    <p role="alert" className="motion-fade mt-4 rounded-2xl bg-[#fdecef] px-4 py-3 text-sm font-bold text-[#c81e43]">
      {error}
    </p>
  ) : null;

  return (
    <div className="pb-12">
      <MobilePageHeader title="" backHref="/" />

      <div className="shell">
        <div className="card mx-auto max-w-[560px] px-5 py-7 lg:mt-8 lg:px-10 lg:py-10">
          <header className="flex flex-col items-center text-center">
            <LogoMark className="size-14" />
            <h1 className="mt-3 text-2xl font-extrabold text-ink lg:text-3xl">{t("حذف الحساب")}</h1>
            <p className="mt-1.5 text-sm font-bold text-brand">
              {storeName ? `${storeName} · ${t("ناوي أوردرز")}` : t("ناوي أوردرز")}
            </p>
          </header>

          {done ? (
            <div role="status" className="mt-7 text-center">
              <CheckCircle2 className="mx-auto size-14 text-success" strokeWidth={1.7} />
              <h2 className="mt-4 text-xl font-extrabold">{t("تم حذف حسابك")}</h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                {t("حسابك اتقفل، وباقي بياناتك الشخصية بتتمسح خلال دقائق. تقدر تسجل من جديد بنفس الرقم في أي وقت.")}
              </p>
              <Link href="/" className={buttonStyles({ block: true, className: "mt-6" })}>
                {t("الرجوع للرئيسية")}
              </Link>
            </div>
          ) : challenge ? (
            <form onSubmit={onConfirm} className="mt-7" noValidate>
              <p className="rounded-2xl bg-brand-soft px-4 py-3 text-sm leading-7 text-ink">
                {t("لو الرقم ده له حساب، هيوصلك كود تأكيد في رسالة SMS.")}{" "}
                <span className="font-extrabold" dir="ltr">
                  {challenge.phone}
                </span>{" "}
                <button type="button" onClick={changePhone} disabled={busy} className="font-bold text-brand underline">
                  {t("تغيير الرقم")}
                </button>
              </p>

              <label htmlFor="deletion-code" className="mt-5 block text-sm font-extrabold">
                {t("كود التأكيد")}
              </label>
              <input
                id="deletion-code"
                ref={codeInput}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH))}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                className="field mt-2.5 bg-white text-center text-xl font-extrabold tracking-[0.35em]"
              />
              <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted">
                <span>
                  {codeSeconds > 0
                    ? t("الكود صالح لمدة {time}", { time: formatCountdown(codeSeconds) })
                    : t("انتهت صلاحية الكود، اطلب كود جديد")}
                </span>
                <button
                  type="button"
                  onClick={() => void sendCode()}
                  disabled={busy || cooldown > 0}
                  className="font-bold text-brand disabled:text-muted"
                >
                  {cooldown > 0
                    ? t("كود جديد بعد {time}", { time: formatCountdown(cooldown) })
                    : t("إرسال كود جديد")}
                </button>
              </div>

              <label htmlFor="deletion-word" className="mt-5 block text-sm font-extrabold">
                {t("اكتب كلمة {word} للتأكيد", { word: DELETE_WORD })}
              </label>
              <input
                id="deletion-word"
                value={word}
                onChange={(event) => setWord(event.target.value)}
                placeholder={DELETE_WORD}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                dir="ltr"
                className="field mt-2.5 bg-white text-center font-extrabold"
              />

              {errorMessage}

              <button
                type="submit"
                disabled={!canDelete}
                aria-busy={busy}
                className="motion-press mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#c81e43] text-base font-extrabold text-white transition hover:bg-[#b01839] disabled:pointer-events-none disabled:bg-cream-100 disabled:text-muted"
              >
                {busy ? (
                  <LoadingIndicator className="size-6" label={t("جاري التحميل...")} />
                ) : (
                  <>
                    <Trash2 className="size-5" />
                    {t("احذف حسابي نهائياً")}
                  </>
                )}
              </button>
            </form>
          ) : (
            <>
              <p className="mt-5 text-center text-sm leading-7 text-muted">
                {t("تقدر تحذف حسابك وبياناتك من هنا من غير تسجيل دخول. الحذف نهائي ومش هينفع ترجع الحساب أو نقاط الولاء.")}
              </p>

              <DataList title={t("هنمسح إيه؟")} items={deletedData.map((item) => t(item))} />
              <DataList title={t("هنحتفظ بإيه؟")} items={keptData.map((item) => t(item))} />

              <p className="mt-4 text-xs leading-6 text-muted">
                {t("مش هينفع تحذف حسابك وفيه طلب لسه شغال. الحذف للمطعم ده بس.")}{" "}
                <Link href="/privacy-policy" className="font-bold text-brand underline">
                  {t("سياسة الخصوصية")}
                </Link>
              </p>

              <form onSubmit={onRequest} className="mt-6 border-t border-line pt-6" noValidate>
                <label htmlFor="deletion-phone" className="block text-sm font-extrabold">
                  {t("رقم الموبايل المسجل بيه الحساب")}
                </label>
                <input
                  id="deletion-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(clampPhoneInput(event.target.value))}
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="01012345678"
                  dir="ltr"
                  className="field mt-2.5 bg-white font-bold rtl:text-right"
                />

                <label htmlFor="deletion-reason" className="mt-5 block text-sm font-extrabold">
                  {t("سبب الحذف (اختياري)")}
                </label>
                <select
                  id="deletion-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="field mt-2.5 bg-white text-sm font-bold"
                >
                  <option value="">{t("اختار السبب")}</option>
                  {deletionReasons.map((item) => (
                    <option key={item.id} value={item.id}>
                      {t(item.label)}
                    </option>
                  ))}
                </select>

                {reason ? (
                  <>
                    <label htmlFor="deletion-details" className="mt-5 block text-sm font-extrabold">
                      {t("تحب تضيف حاجة؟ (اختياري)")}
                    </label>
                    <textarea
                      id="deletion-details"
                      value={details}
                      maxLength={500}
                      onChange={(event) => setDetails(event.target.value)}
                      className="field mt-2.5 min-h-24 resize-none bg-white text-sm leading-7"
                    />
                  </>
                ) : null}

                {errorMessage}

                <Button
                  type="submit"
                  size="lg"
                  block
                  className="mt-6"
                  disabled={!isCompletePhone(phone) || busy || cooldown > 0}
                  aria-busy={busy}
                >
                  {busy ? (
                    <LoadingIndicator className="size-6" label={t("جاري التحميل...")} />
                  ) : cooldown > 0 ? (
                    t("كود جديد بعد {time}", { time: formatCountdown(cooldown) })
                  ) : (
                    <>
                      <ShieldCheck className="size-5" />
                      {t("ابعت كود التأكيد")}
                    </>
                  )}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Until SMS is connected the server returns the code, and the login screen shows it the same way */}
      {shownCode && challenge && !done ? (
        <OtpCodeDialog
          code={shownCode}
          channel="sms"
          expiresInSeconds={codeSeconds}
          onUse={() => {
            setCode(shownCode);
            setShownCode(null);
          }}
          onClose={() => setShownCode(null)}
        />
      ) : null}
    </div>
  );
}

function DataList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="mt-5 rounded-2xl bg-cream-50 p-4">
      <h2 className="text-sm font-extrabold text-ink">{title}</h2>
      <ul className="mt-2 list-disc space-y-1 ps-5 text-sm leading-7 text-muted">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
