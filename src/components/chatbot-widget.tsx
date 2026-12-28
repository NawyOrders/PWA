"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { RotateCcw, Send, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { ServoAvatar } from "@/components/servo-avatar";
import {
  CHATBOT_MAX_MESSAGE_LENGTH,
  chatbotApi,
  chatbotErrorMessageKey,
} from "@/lib/chatbot-api";
import {
  CHAT_HEAD_STORAGE_KEY,
  chatSheetHeight,
  chatSheetTop,
  clampPosition,
  readStoredPosition,
  snapToEdge,
  type ChatHeadEdge,
  type ChatHeadPosition,
  type ChatHeadViewport,
} from "@/lib/chat-head-position";

type Turn = {
  id: string;
  from: "user" | "assistant";
  text: string;
};

type DragOrigin = {
  pointerId: number;
  startX: number;
  startY: number;
  originLeft: number;
  originTop: number;
  moved: boolean;
};

const LAUNCHER_SIZE = 56;
const EDGE_MARGIN = 16;
const PANEL_GAP = 16;
const NARROW_MARGIN = 12;
const BOTTOM_INSET = 88;
const BOTTOM_INSET_WIDE = 108;
const TAP_SLOP_PX = 6;

let localTurnId = 0;
function nextTurnId(prefix: string): string {
  localTurnId += 1;
  return `${prefix}-${localTurnId}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// The launcher is positioned with physical coordinates, so logical edges need
// the writing direction: in RTL "start" is the right side.
function edgeLeft(edge: ChatHeadEdge, viewportWidth: number, rtl: boolean): number {
  const onRight = (edge === "start") === rtl;
  return onRight ? Math.max(EDGE_MARGIN, viewportWidth - LAUNCHER_SIZE - EDGE_MARGIN) : EDGE_MARGIN;
}

// env() is only readable through CSS, so a hidden probe exposes the insets
function readSafeAreaInsets(): { top: number; bottom: number } {
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;" +
    "padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)";
  document.body.appendChild(probe);
  const style = window.getComputedStyle(probe);
  const top = Number.parseFloat(style.paddingTop) || 0;
  const bottom = Number.parseFloat(style.paddingBottom) || 0;
  probe.remove();
  return { top, bottom };
}

// Arabic-first floating assistant. The conversation lives in React state only,
// never in storage or the service worker.
export function ChatbotWidget({
  /**
   * A phone has no room to spare: away from the home screen the launcher would
   * sit on top of the page's own controls, so it is hidden there and only there.
   * A wide screen keeps it everywhere, beside the content rather than over it.
   */
  mobileHomeOnly = false,
}: {
  mobileHomeOnly?: boolean;
} = {}) {
  const { loggedIn, ready, sessionStatus, openLoginPrompt, getAccessToken, t, branding, dir } =
    useApp();
  // Only a live grant can actually carry a bearer token to the API
  const sessionActive = sessionStatus === "active";
  const rtl = dir !== "ltr";

  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [retryText, setRetryText] = useState<string | null>(null);
  const [unread, setUnread] = useState(false);

  const [position, setPosition] = useState<ChatHeadPosition | null>(null);
  const [viewport, setViewport] = useState<ChatHeadViewport | null>(null);
  const [wide, setWide] = useState(false);
  const [dragPoint, setDragPoint] = useState<{ left: number; top: number } | null>(null);
  const [pointerActive, setPointerActive] = useState(false);

  const historyLoaded = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<DragOrigin | null>(null);
  const movedRef = useRef(false);
  const openRef = useRef(false);

  // Placement is client-only: measure the viewport, then restore and clamp
  useEffect(() => {
    const measure = () => {
      const isWide = window.matchMedia("(min-width: 1024px)").matches;
      const insets = readSafeAreaInsets();
      // The visual viewport is what the customer can actually see: it shrinks
      // when the keyboard opens, and that is the box the sheet must fit in
      const visual = window.visualViewport;
      const next: ChatHeadViewport = {
        width: Math.round(visual?.width ?? window.innerWidth),
        height: Math.round(visual?.height ?? window.innerHeight),
        safeTop: insets.top,
        safeBottom: insets.bottom,
        bottomInset: isWide ? BOTTOM_INSET_WIDE : BOTTOM_INSET,
      };
      setWide(isWide);
      setViewport(next);
      setPosition((current) => {
        let stored: ChatHeadPosition | null = null;
        try {
          stored = readStoredPosition(localStorage.getItem(CHAT_HEAD_STORAGE_KEY), next.height);
        } catch {
          stored = null;
        }
        return clampPosition(current ?? stored ?? readStoredPosition(null, next.height), next, LAUNCHER_SIZE);
      });
    };

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, []);

  useEffect(() => {
    openRef.current = open;
    if (open) setUnread(false);
  }, [open]);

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

  // A signed-out visitor is sent to the existing login prompt, never to the API.
  useEffect(() => {
    if (open && ready && (!loggedIn || sessionStatus === "signed-out")) {
      setOpen(false);
    }
  }, [open, ready, loggedIn, sessionStatus]);

  function closePanel() {
    setOpen(false);
    launcherRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePanel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function persistPosition(next: ChatHeadPosition) {
    try {
      localStorage.setItem(CHAT_HEAD_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be full or disabled; the launcher still works in memory
    }
  }

  function commitPosition(next: ChatHeadPosition) {
    if (!viewport) return;
    const clamped = clampPosition(next, viewport, LAUNCHER_SIZE);
    setPosition(clamped);
    persistPosition(clamped);
  }

  function toggle() {
    if (!ready) return;
    // A flag without a session is a visitor who has to sign in again
    if (!open && (!loggedIn || sessionStatus === "signed-out")) {
      openLoginPrompt();
      return;
    }
    setOpen((current) => !current);
  }

  function onLauncherClick() {
    // A drag also emits a click; it must not be mistaken for a tap
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    toggle();
  }

  function onLauncherKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!viewport) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const step = Math.max(1, viewport.height * 0.1);
      commitPosition({
        edge: position?.edge ?? "end",
        y: (position?.y ?? 0) + (event.key === "ArrowDown" ? step : -step),
      });
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const toRight = event.key === "ArrowRight";
      commitPosition({
        edge: toRight === rtl ? "start" : "end",
        y: position?.y ?? 0,
      });
    }
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!viewport || (event.button !== 0 && event.pointerType === "mouse")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      moved: false,
    };
    movedRef.current = false;
    setPointerActive(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer may already be gone; the drag still tracks via move events
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !viewport) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < TAP_SLOP_PX) return;
    drag.moved = true;
    movedRef.current = true;
    setDragPoint({
      left: clamp(drag.originLeft + dx, EDGE_MARGIN / 2, Math.max(0, viewport.width - LAUNCHER_SIZE - EDGE_MARGIN / 2)),
      top: clamp(
        drag.originTop + dy,
        viewport.safeTop + EDGE_MARGIN / 2,
        Math.max(0, viewport.height - LAUNCHER_SIZE - viewport.safeBottom - EDGE_MARGIN / 2),
      ),
    });
  }

  function endPointer(event: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;

    if (typeof event.currentTarget.hasPointerCapture === "function") {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // Losing capture is harmless; the drag is already finished
        }
      }
    }
    setPointerActive(false);

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const moved = drag.moved || Math.hypot(dx, dy) >= TAP_SLOP_PX;
    if (cancelled || !moved || !viewport) {
      movedRef.current = false;
      setDragPoint(null);
      return;
    }

    const left = clamp(drag.originLeft + dx, 0, Math.max(0, viewport.width - LAUNCHER_SIZE));
    const top = clamp(drag.originTop + dy, 0, Math.max(0, viewport.height - LAUNCHER_SIZE));
    commitPosition({
      edge: snapToEdge(left + LAUNCHER_SIZE / 2, viewport.width, rtl),
      y: top,
    });
    setDragPoint(null);
    // Swallow the click that usually follows a pointer release
    movedRef.current = true;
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
      if (!openRef.current) setUnread(true);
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

  const placed = position !== null && viewport !== null;
  const restLeft = placed ? edgeLeft(position.edge, viewport.width, rtl) : null;
  const restTop = placed ? clampPosition(position, viewport, LAUNCHER_SIZE).y : null;

  const launcherStyle: CSSProperties = placed
    ? {
        left: dragPoint?.left ?? restLeft ?? EDGE_MARGIN,
        top: dragPoint?.top ?? restTop ?? 0,
        // The head owns the gesture: without this the browser pans the page and
        // cancels the pointer stream, which is why touch drag never worked
        touchAction: "none",
      }
    : {
        bottom: `calc(${BOTTOM_INSET}px + env(safe-area-inset-bottom))`,
        insetInlineEnd: EDGE_MARGIN,
        touchAction: "none",
      };

  const launcherAtRight = placed ? (position.edge === "start") === rtl : rtl;
  const launcherOnLowerHalf = placed ? position.y >= viewport.height / 2 : true;
  const panelStyle: CSSProperties | undefined =
    !placed || !viewport
      ? undefined
      : wide
        ? {
            width: 390,
            bottom: 24,
            maxHeight: "min(560px, calc(100vh - 48px))",
            ...(launcherAtRight ? { left: 24 } : { right: 24 }),
          }
        : {
            // A bottom sheet inside the visual viewport: the composer stays
            // above the keyboard because the height follows the viewport
            left: NARROW_MARGIN,
            right: NARROW_MARGIN,
            top: chatSheetTop(viewport.height),
            height: chatSheetHeight(viewport.height),
          };

  const restaurantName = branding?.nameAr?.trim() || t("مطعمنا");
  const greeting = t("أهلاً، أنا سيرفو، مساعدك في {name}", { name: restaurantName });

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        onClick={onLauncherClick}
        onKeyDown={onLauncherKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => endPointer(event, false)}
        onPointerCancel={(event) => endPointer(event, true)}
        aria-label={t("افتح المساعد سيرفو")}
        aria-expanded={open}
        className={`fixed z-50 ${mobileHomeOnly ? "hidden lg:grid" : "grid"} size-14 place-items-center rounded-full bg-brand text-brand-contrast shadow-pop ${
          pointerActive
            ? "cursor-grabbing"
            : "cursor-grab transition-[left,top] duration-200 ease-out motion-reduce:transition-none"
        }`}
        style={launcherStyle}
      >
        <ServoAvatar size={36} />
        {unread && !open ? (
          <span
            aria-hidden="true"
            className="absolute end-0 top-0 size-3.5 rounded-full bg-gold ring-2 ring-cream-50"
          />
        ) : null}
      </button>

      {open && placed ? (
        <section
          role="dialog"
          aria-label={t("المساعد الذكي")}
          className={`fixed z-[60] ${mobileHomeOnly ? "hidden lg:flex" : "flex"} flex-col overflow-hidden rounded-[24px] border border-line bg-cream-50 shadow-pop`}
          style={panelStyle}
        >
          <header className="flex items-center gap-3 border-b border-line bg-white px-4 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft">
              <ServoAvatar size={40} />
            </span>
            <div className="min-w-0 flex-1 text-start">
              <h2 className="truncate text-sm font-extrabold text-ink">{t("سيرفو")}</h2>
              <p className="truncate text-[11px] font-semibold text-muted">{t("متصل الآن")}</p>
            </div>
            <button
              type="button"
              onClick={closePanel}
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
              <div className="flex items-end justify-start gap-2">
                <ServoAvatar size={28} className="shrink-0" />
                <p className="max-w-[82%] whitespace-pre-wrap break-words rounded-2xl border border-line bg-cream-50 p-3 text-sm font-semibold leading-6 text-ink">
                  {greeting}
                </p>
              </div>
            ) : null}

            {turns.map((turn) =>
              turn.from === "user" ? (
                <div key={turn.id} className="flex justify-end">
                  <p className="max-w-[82%] whitespace-pre-wrap break-words rounded-2xl bg-brand p-3 text-sm font-semibold leading-6 text-brand-contrast">
                    {turn.text}
                  </p>
                </div>
              ) : (
                <div key={turn.id} className="flex items-end justify-start gap-2">
                  <ServoAvatar size={28} className="shrink-0" />
                  <p className="max-w-[82%] whitespace-pre-wrap break-words rounded-2xl border border-line bg-cream-50 p-3 text-sm font-semibold leading-6 text-ink">
                    {turn.text}
                  </p>
                </div>
              ),
            )}

            {pending ? (
              <div className="flex items-center justify-start gap-2">
                <ServoAvatar size={28} className="shrink-0" />
                <span className="inline-flex items-center gap-1 rounded-2xl border border-line bg-cream-50 px-3 py-3">
                  <span className="sr-only">{t("المساعد بيكتب…")}</span>
                  <span className="size-1.5 rounded-full bg-brand motion-safe:animate-bounce" />
                  <span className="size-1.5 rounded-full bg-brand motion-safe:animate-bounce [animation-delay:120ms]" />
                  <span className="size-1.5 rounded-full bg-brand motion-safe:animate-bounce [animation-delay:240ms]" />
                </span>
              </div>
            ) : null}

            {errorKey ? (
              <div className="rounded-2xl bg-peach p-3 text-center">
                <p className="text-xs font-bold leading-5 text-ink">{t(errorKey)}</p>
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
            className="flex items-center gap-2 border-t border-line bg-white p-2.5 pb-[max(10px,env(safe-area-inset-bottom))]"
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={CHATBOT_MAX_MESSAGE_LENGTH}
              placeholder={t("اكتب رسالتك...")}
              aria-label={t("اكتب رسالتك...")}
              disabled={pending}
              className="min-w-0 flex-1 rounded-full bg-transparent px-2 py-1 text-sm text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
            />
            <button
              type="submit"
              aria-label={t("إرسال")}
              disabled={pending || draft.trim() === ""}
              className="motion-press grid size-10 shrink-0 place-items-center rounded-full bg-brand text-brand-contrast transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-4 rtl:rotate-180" strokeWidth={2} />
            </button>
          </form>
        </section>
      ) : null}
    </>
  );
}
