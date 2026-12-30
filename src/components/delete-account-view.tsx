"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, Check, Trash2, X } from "lucide-react";
import { LoadingIndicator } from "@/components/loading-indicator";
import { LogoMark } from "@/components/logo";
import { OtpCodeDialog } from "@/components/otp-code-dialog";
import { useApp } from "@/components/providers";
import { MobilePageHeader } from "@/components/ui";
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

const panel = "overflow-hidden rounded-2xl border border-[#e3dfdb] bg-white shadow-[0_1px_3px_rgba(32,26,22,0.06)]";
const panelFooter =
  "flex flex-col-reverse gap-2.5 border-t border-line bg-[#fafafa] px-5 py-4 sm:flex-row sm:justify-end lg:px-7";
const labelStyle = "block text-sm font-bold text-ink";
const inputStyle =
  "mt-2 h-12 w-full rounded-xl border border-[#e3dfdb] bg-white px-4 text-base text-ink outline-none transition placeholder:text-muted/60 focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-[#fafafa]";
const buttonBase =
  "motion-press inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition disabled:pointer-events-none disabled:opacity-45";
const secondaryButton = `${buttonBase} border border-[#e3dfdb] bg-white text-ink hover:bg-[#f5f5f5]`;
const primaryButton = `${buttonBase} bg-ink text-white hover:bg-ink/85`;
const dangerButton = `${buttonBase} bg-[#c81e43] text-white hover:bg-[#b01839]`;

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

  // Focus moves as soon as the field appears. Later, it could interrupt somebody who is typing
  const challengeId = challenge?.id;
  const codeIsShown = shownCode !== null;
  useEffect(() => {
    if (challengeId && !codeIsShown) codeInput.current?.focus();
  }, [challengeId, codeIsShown]);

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

  const [beforeWord, afterWord] = t("اكتب كلمة {word} للتأكيد").split("{word}");
  const step = done ? 3 : challenge ? 2 : 1;

  const errorMessage = error ? (
    <p
      role="alert"
      className="motion-fade mt-5 flex items-start gap-2.5 rounded-xl border border-[#f5c2cc] bg-[#fef3f5] px-4 py-3 text-sm font-semibold text-[#b01839]"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      {error}
    </p>
  ) : null;

  return (
    <div className="pb-14">
      <MobilePageHeader title="" backHref="/" />

      <div className="shell">
        <div className="mx-auto max-w-[1000px] lg:pt-10">
          <header>
            <div className="flex items-center gap-2.5">
              <LogoMark className="size-9" />
              <p className="text-sm font-bold text-muted">
                {storeName ? `${storeName} · ${t("ناوي أوردرز")}` : t("ناوي أوردرز")}
              </p>
            </div>
            <h1 className="mt-5 text-[28px] font-extrabold leading-tight text-ink lg:text-4xl">{t("حذف الحساب")}</h1>
            <p className="mt-2 max-w-xl text-sm leading-7 text-muted">
              {t("احذف حسابك وبياناتك الشخصية من غير تسجيل دخول. العملية بتاخد أقل من دقيقة.")}
            </p>
          </header>

          <Steps current={step} />

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className={panel}>
              {done ? (
                <div role="status" className="px-6 py-12 text-center">
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-success/10 text-success">
                    <Check className="size-8" strokeWidth={2.4} />
                  </span>
                  <h2 className="mt-5 text-xl font-extrabold">{t("تم حذف حسابك")}</h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-muted">
                    {t("حسابك اتقفل، وباقي بياناتك الشخصية بتتمسح خلال دقائق. تقدر تسجل من جديد بنفس الرقم في أي وقت.")}
                  </p>
                  <Link href="/" className={`${secondaryButton} mt-7`}>
                    {t("الرجوع للرئيسية")}
                  </Link>
                </div>
              ) : challenge ? (
                <form onSubmit={onConfirm} noValidate>
                  <div className="p-5 lg:p-7">
                    <h2 className="text-lg font-extrabold">{t("أكد حذف الحساب")}</h2>
                    <p className="mt-1.5 text-sm leading-7 text-muted">
                      {t("لو الرقم ده له حساب، هيوصلك كود تأكيد في رسالة SMS.")}{" "}
                      <span className="font-extrabold text-ink" dir="ltr">
                        {challenge.phone}
                      </span>
                    </p>

                    <label htmlFor="deletion-code" className={`${labelStyle} mt-6`}>
                      {t("كود التأكيد")}
                    </label>
                    <input
                      id="deletion-code"
                      ref={codeInput}
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      dir="ltr"
                      className={`${inputStyle} text-center font-mono text-2xl font-bold tracking-[0.4em] placeholder:text-line-strong`}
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
                        className="font-bold text-brand hover:underline disabled:text-muted disabled:no-underline"
                      >
                        {cooldown > 0
                          ? t("كود جديد بعد {time}", { time: formatCountdown(cooldown) })
                          : t("إرسال كود جديد")}
                      </button>
                    </div>

                    <div className="mt-6 border-t border-line pt-6">
                      <label htmlFor="deletion-word" className={labelStyle}>
                        {beforeWord}
                        <code
                          dir="ltr"
                          className="mx-0.5 inline-block select-all rounded-md border border-[#e3dfdb] bg-[#f5f5f5] px-1.5 py-0.5 font-mono text-[13px] font-bold text-[#c81e43]"
                        >
                          {DELETE_WORD}
                        </code>
                        {afterWord}
                      </label>
                      <div className="relative" dir="ltr">
                        <input
                          id="deletion-word"
                          value={word}
                          onChange={(event) => setWord(event.target.value)}
                          autoComplete="off"
                          autoCapitalize="characters"
                          autoCorrect="off"
                          spellCheck={false}
                          className={`${inputStyle} pe-11 font-mono font-semibold uppercase ${
                            wordMatches ? "border-success focus:border-success focus:ring-success/10" : ""
                          }`}
                        />
                        {wordMatches ? (
                          <Check
                            aria-hidden
                            className="absolute end-4 top-[calc(50%+4px)] size-5 -translate-y-1/2 text-success"
                            strokeWidth={2.6}
                          />
                        ) : null}
                      </div>
                    </div>

                    {errorMessage}
                  </div>

                  <div className={panelFooter}>
                    <button type="button" onClick={changePhone} disabled={busy} className={secondaryButton}>
                      {t("تغيير الرقم")}
                    </button>
                    <button type="submit" disabled={!canDelete} aria-busy={busy} className={dangerButton}>
                      {busy ? (
                        <LoadingIndicator className="size-5" label={t("جاري التحميل...")} />
                      ) : (
                        <>
                          <Trash2 className="size-4" />
                          {t("احذف حسابي نهائياً")}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={onRequest} noValidate>
                  {/* Typing before the page is interactive would be lost, so the fields wait for it */}
                  <fieldset disabled={!ready} className="min-w-0 p-5 lg:p-7">
                    <p className="flex items-start gap-3 rounded-xl border border-[#f5c2cc] bg-[#fef3f5] p-4 text-sm leading-6 text-[#8f1730]">
                      <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                      <span>
                        <strong className="block font-extrabold">{t("الحذف نهائي")}</strong>
                        {t("مش هينفع ترجع الحساب أو نقاط الولاء بعد الحذف.")}
                      </span>
                    </p>

                    <label htmlFor="deletion-phone" className={`${labelStyle} mt-6`}>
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
                      className={`${inputStyle} font-semibold rtl:text-right`}
                    />
                    <p className="mt-2 text-xs text-muted">{t("هنبعتلك كود عشان نتأكد إن الحساب بتاعك.")}</p>

                    <fieldset className="mt-6 min-w-0">
                      <legend className={labelStyle}>{t("سبب الحذف (اختياري)")}</legend>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {deletionReasons.map((item) => (
                          <label
                            key={item.id}
                            className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#e3dfdb] bg-white px-3.5 py-3 text-sm font-semibold transition hover:border-ink/40 has-checked:border-brand has-checked:bg-brand-soft/50 has-focus-visible:ring-2 has-focus-visible:ring-brand/30"
                          >
                            <input
                              type="radio"
                              name="deletion-reason"
                              value={item.id}
                              checked={reason === item.id}
                              onChange={() => setReason(item.id)}
                              className="size-4 shrink-0 accent-brand"
                            />
                            {t(item.label)}
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    {reason ? (
                      <>
                        <label htmlFor="deletion-details" className={`${labelStyle} mt-5`}>
                          {t("تحب تضيف حاجة؟ (اختياري)")}
                        </label>
                        <textarea
                          id="deletion-details"
                          value={details}
                          maxLength={500}
                          onChange={(event) => setDetails(event.target.value)}
                          className={`${inputStyle} h-auto min-h-24 resize-none py-3 leading-7`}
                        />
                      </>
                    ) : null}

                    {errorMessage}
                  </fieldset>

                  <div className={panelFooter}>
                    <Link href="/" className={secondaryButton}>
                      {t("الغاء")}
                    </Link>
                    <button
                      type="submit"
                      disabled={!isCompletePhone(phone) || busy || cooldown > 0}
                      aria-busy={busy}
                      className={primaryButton}
                    >
                      {busy ? (
                        <LoadingIndicator className="size-5" label={t("جاري التحميل...")} />
                      ) : cooldown > 0 ? (
                        t("كود جديد بعد {time}", { time: formatCountdown(cooldown) })
                      ) : (
                        t("ابعت كود التأكيد")
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {done ? null : (
              <aside className={`${panel} divide-y divide-line`}>
                <DataList
                  title={t("هنمسح إيه؟")}
                  items={deletedData.map((item) => t(item))}
                  icon={<X className="size-3.5" strokeWidth={3} />}
                  tone="bg-[#fdecef] text-[#c81e43]"
                />
                <DataList
                  title={t("هنحتفظ بإيه؟")}
                  items={keptData.map((item) => t(item))}
                  icon={<Check className="size-3.5" strokeWidth={3} />}
                  tone="bg-cream-100 text-muted"
                />
                <p className="p-5 text-xs leading-6 text-muted">
                  {t("مش هينفع تحذف حسابك وفيه طلب لسه شغال. الحذف للمطعم ده بس.")}{" "}
                  <Link href="/privacy-policy" className="font-bold text-brand hover:underline">
                    {t("سياسة الخصوصية")}
                  </Link>
                </p>
              </aside>
            )}
          </div>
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

const stepLabels = ["بيانات الحساب", "التأكيد", "تم الحذف"];

function Steps({ current }: { current: number }) {
  const { t } = useApp();
  return (
    <ol className="mt-7 flex items-center gap-2 sm:gap-3">
      {stepLabels.map((label, index) => {
        const number = index + 1;
        const passed = number < current || current === stepLabels.length;
        const active = number === current;
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className={`flex items-center gap-2 sm:gap-3 ${index > 0 ? "flex-1" : ""}`}
          >
            {index > 0 ? (
              <span aria-hidden className={`h-px flex-1 ${number <= current ? "bg-ink" : "bg-[#e3dfdb]"}`} />
            ) : null}
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                passed || active ? "bg-ink text-white" : "border border-[#e3dfdb] bg-white text-muted"
              }`}
            >
              {passed ? <Check className="size-3.5" strokeWidth={3} /> : number}
            </span>
            <span className={`whitespace-nowrap text-xs font-bold sm:text-sm ${passed || active ? "text-ink" : "text-muted"}`}>
              {t(label)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function DataList({ title, items, icon, tone }: { title: string; items: string[]; icon: ReactNode; tone: string }) {
  return (
    <section className="p-5">
      <h2 className="text-sm font-extrabold text-ink">{title}</h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-[13px] leading-6 text-ink/75">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${tone}`}>{icon}</span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
