"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, MessageCircle, RotateCcw, Send, X } from "lucide-react";
import { useApp } from "@/components/providers";
import {
  CHATBOT_MAX_MESSAGE_LENGTH,
  chatbotApi,
  chatbotErrorMessageKey,
} from "@/lib/chatbot-api";

type Turn = {
  id: string;
  from: "user" | "assistant";
  text: string;
};

let localTurnId = 0;
function nextTurnId(prefix: string): string {
  localTurnId += 1;
  return `${prefix}-${localTurnId}`;
}

// Arabic-first floating assistant. The conversation lives in React state only,
// never in storage or the service worker.
export function ChatbotWidget() {
  const { loggedIn, ready, sessionStatus, openLoginPrompt, getAccessToken, t } =
    useApp();
  // Only a live grant can actually carry a bearer token to the API
  const sessionActive = sessionStatus === "active";
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [retryText, setRetryText] = useState<string | null>(null);
  const historyLoaded = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // History loads once, on the first open of a live session. A stale stored
  // flag can say "signed in" with no grant behind it, so the grant decides.
  useEffect(() => {
    if (!open || !loggedIn || !sessionActive || historyLoaded.current) return;
    historyLoaded.current = true;
    let cancelled = false;

    void (async () => {
      setLoadingHistory(true);
      setErrorKey(null);
      // Anonymous access is not part of the contract, so the widget is gated by
      // the existing login flow and only ever calls the API with a bearer token.
      const token = await getAccessToken();
      if (!token) {
        if (!cancelled) {
          setLoadingHistory(false);
          setErrorKey("انتهت الجلسة، سجّل الدخول تاني");
          openLoginPrompt();
        }
        return;
      }
      try {
        const history = await chatbotApi.history(token);
        if (cancelled) return;
        setTurns(
          history.messages
            .filter((message) => (message.content ?? "").trim() !== "")
            .map((message) => ({
              id: nextTurnId("h"),
              from: message.role === "user" ? "user" : "assistant",
              text: message.content ?? "",
            })),
        );
      } catch (error) {
        if (!cancelled) setErrorKey(chatbotErrorMessageKey(error));
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, loggedIn, sessionActive, getAccessToken, openLoginPrompt]);

  // Someone signing out must not hand their conversation to the next sign-in
  useEffect(() => {
    if (sessionStatus !== "signed-out") return;
    historyLoaded.current = false;
    setTurns([]);
  }, [sessionStatus]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, pending]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // A signed-out visitor is sent to the existing login prompt, never to the API.
  useEffect(() => {
    if (open && ready && (!loggedIn || sessionStatus === "signed-out")) {
      setOpen(false);
    }
  }, [open, ready, loggedIn, sessionStatus]);

  function toggle() {
    if (!ready) return;
    // A flag without a session is a visitor who has to sign in again
    if (!open && (!loggedIn || sessionStatus === "signed-out")) {
      openLoginPrompt();
      return;
    }
    setOpen((current) => !current);
  }

  async function deliver(message: string, appendUser: boolean) {
    if (pending) return;
    // No live grant means no bearer token: ask for sign-in instead of calling
    // the API, so a stale stored flag cannot turn into a string of 401s.
    if (!sessionActive) {
      setErrorKey("انتهت الجلسة، سجّل الدخول تاني");
      setRetryText(message);
      openLoginPrompt();
      return;
    }
    setErrorKey(null);
    setRetryText(null);
    setPending(true);
    if (appendUser) {
      setTurns((current) => [
        ...current,
        { id: nextTurnId("u"), from: "user", text: message },
      ]);
    }

    const token = await getAccessToken();
    if (!token) {
      setPending(false);
      setErrorKey("انتهت الجلسة، سجّل الدخول تاني");
      setRetryText(message);
      return;
    }

    try {
      const reply = await chatbotApi.send(token, message);
      setTurns((current) => [
        ...current,
        {
          id: reply.messageId || nextTurnId("a"),
          from: "assistant",
          text: reply.reply ?? "",
        },
      ]);
    } catch (error) {
      setErrorKey(chatbotErrorMessageKey(error));
      setRetryText(message);
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || pending) return;
    // Keep the draft when there is nothing to send with, so it is not lost
    if (!sessionActive) {
      setErrorKey("انتهت الجلسة، سجّل الدخول تاني");
      openLoginPrompt();
      return;
    }
    setDraft("");
    void deliver(message, true);
  }

  return (
    <>
      {open ? (
        <section
          role="dialog"
          aria-label={t("المساعد الذكي")}
          className="fixed inset-x-3 bottom-[calc(88px+env(safe-area-inset-bottom))] z-50 flex max-h-[72vh] flex-col overflow-hidden rounded-[24px] border border-line bg-cream-50 shadow-pop lg:inset-x-auto lg:end-6 lg:bottom-[108px] lg:h-[min(560px,calc(100vh-160px))] lg:w-[390px]"
        >
          <header className="flex items-center gap-3 border-b border-line bg-white px-4 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-white">
              <Bot className="size-5" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1 text-start">
              <h2 className="truncate text-sm font-extrabold text-ink">
                {t("المساعد الذكي")}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("إغلاق")}
              className="motion-press grid size-8 place-items-center rounded-full bg-cream-50 text-ink transition hover:bg-brand-soft"
            >
              <X className="size-4" />
            </button>
          </header>

          <div
            role="log"
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {loadingHistory ? (
              <p className="text-center text-xs font-bold text-muted">
                {t("جاري التحميل…")}
              </p>
            ) : null}

            {!loadingHistory && turns.length === 0 ? (
              <p className="mx-auto max-w-[220px] rounded-2xl bg-white p-4 text-center text-xs font-semibold leading-6 text-muted shadow-soft">
                {t("ابعت رسالتك والمساعد هيرد عليك")}
              </p>
            ) : null}

            {turns.map((turn) =>
              turn.from === "user" ? (
                <div key={turn.id} className="flex justify-end">
                  <p className="max-w-[82%] whitespace-pre-wrap break-words rounded-2xl bg-brand p-3 text-sm font-semibold leading-6 text-white">
                    {turn.text}
                  </p>
                </div>
              ) : (
                <div key={turn.id} className="flex justify-start">
                  <p className="max-w-[82%] whitespace-pre-wrap break-words rounded-2xl bg-white p-3 text-sm font-semibold leading-6 text-ink shadow-soft">
                    {turn.text}
                  </p>
                </div>
              ),
            )}

            {pending ? (
              <p className="text-xs font-bold text-muted">
                {t("المساعد بيكتب…")}
              </p>
            ) : null}

            {errorKey ? (
              <div className="rounded-2xl bg-peach p-3 text-center">
                <p className="text-xs font-bold leading-5 text-ink">
                  {t(errorKey)}
                </p>
                {retryText && !pending ? (
                  <button
                    type="button"
                    onClick={() => void deliver(retryText, false)}
                    className="motion-press mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-brand shadow-soft"
                  >
                    <RotateCcw className="size-3.5" />
                    {t("حاول مرة أخرى")}
                  </button>
                ) : null}
              </div>
            ) : null}

            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={onSubmit}
            className="flex items-center gap-2 border-t border-line bg-white p-2.5"
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={CHATBOT_MAX_MESSAGE_LENGTH}
              placeholder={t("اكتب رسالتك...")}
              aria-label={t("اكتب رسالتك...")}
              disabled={pending}
              className="min-w-0 flex-1 bg-transparent px-2 text-sm text-ink outline-none placeholder:text-muted disabled:opacity-60"
            />
            <button
              type="submit"
              aria-label={t("إرسال")}
              disabled={pending || draft.trim() === ""}
              className="motion-press grid size-10 shrink-0 place-items-center rounded-full bg-brand text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4 rtl:rotate-180" strokeWidth={2} />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={toggle}
          aria-label={t("فتح المساعد")}
          aria-expanded={false}
          className="motion-press fixed end-4 bottom-[calc(88px+env(safe-area-inset-bottom))] z-50 grid size-14 place-items-center rounded-full bg-brand text-white shadow-pop transition hover:-translate-y-0.5 hover:bg-brand-dark lg:end-6 lg:bottom-[108px]"
        >
          <MessageCircle className="size-6" strokeWidth={2} />
        </button>
      )}
    </>
  );
}
