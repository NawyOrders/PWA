"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, Bot, MoreVertical, Paperclip, Send } from "lucide-react";
import { useApp } from "@/components/providers";
import { BackButton, Breadcrumbs } from "@/components/ui";
import { agentReplies, chatSeed, type ChatMessage } from "@/lib/account-data";
import { validateImageFile } from "@/lib/media";

function formatTime(t: (text: string) => string) {
  const now = new Date();
  const hours = ((now.getHours() + 11) % 12) + 1;
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes} ${t(now.getHours() < 12 ? "ص" : "م")}`;
}

export function ChatView() {
  const { t, toast } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>(chatSeed);
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<string | null>(null);
  // Set after mount: the clock differs between server and browser
  const [dayLabel, setDayLabel] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const replyIndex = useRef(0);

  useEffect(() => {
    setDayLabel(`${t("اليوم")} - ${formatTime(t)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const time = formatTime(t);
    setMessages((current) => [
      ...current,
      {
        id: `u-${Date.now()}`,
        from: "user",
        text: attachment ? `📎 ${attachment} , ${text}` : text,
        time,
      },
    ]);
    setDraft("");
    setAttachment(null);
    const reply = agentReplies[replyIndex.current % agentReplies.length];
    replyIndex.current += 1;
    setTimeout(() => {
      setMessages((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          from: "agent",
          text: reply,
          time: formatTime(t),
        },
      ]);
    }, 1200);
  };

  return (
    <div className="pb-10">
      <div className="shell">
        <div className="hidden items-center justify-between pt-6 lg:flex">
          <Breadcrumbs
            items={[
              { label: "الرئيسية", href: "/" },
              { label: "حسابي", href: "/profile" },
              { label: "الدعم الفني", href: "/help/chat" },
            ]}
          />
          <Link
            href="/help"
            className="flex items-center gap-1.5 text-sm font-bold text-brand transition hover:text-brand-dark"
          >
            {t("العودة للمساعدة")}
            <ChevronLeft className="size-4 ltr:rotate-180" />
          </Link>
        </div>

        <div className="sticky top-0 z-30 bg-cream/95 px-4 pb-1 pt-4 backdrop-blur lg:hidden">
          <BackButton href="/help" tone="soft" />
        </div>

        <div className="mx-auto max-w-[640px] px-4 pt-2 lg:max-w-3xl lg:px-0 lg:pt-6">
          <div className="relative lg:mt-6 lg:rounded-[28px] lg:bg-cream-50 lg:p-8 lg:shadow-soft">
            <div className="flex items-center gap-3">
              <div className="card flex min-w-0 flex-1 items-center gap-3 p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-peach text-ink">
                  <MoreVertical className="size-5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1 text-start">
                  <h1 className="truncate text-base font-extrabold lg:text-lg">
                    {t("الدعم الفني")}
                  </h1>
                  <p className="text-xs font-bold text-success">
                    {t("متصل حاليا")}
                  </p>
                </div>
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_14px_26px_-14px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]">
                  <Bot className="size-6" strokeWidth={1.9} />
                </span>
              </div>
            </div>

            <div className="mt-6 flex justify-center">
              <span className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-muted shadow-soft">
                {dayLabel}
              </span>
            </div>

            <div className="motion-stagger mt-6 space-y-4">
              {messages.map((message) =>
                message.from === "agent" ? (
                  <div
                    key={message.id}
                    className="flex items-end justify-start gap-2"
                  >
                    <div className="max-w-[82%] rounded-2xl bg-white p-4 shadow-soft">
                      <p className="text-sm font-semibold leading-7">
                        {t(message.text)}
                      </p>
                      <span className="mt-1 block text-end text-[11px] text-muted">
                        {message.time}
                      </span>
                    </div>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white">
                      <Bot className="size-4" strokeWidth={2} />
                    </span>
                  </div>
                ) : (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl bg-brand p-4 text-white shadow-[0_18px_32px_-20px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]">
                      <p className="text-sm font-semibold leading-7">
                        {t(message.text)}
                      </p>
                      <span className="mt-1 block text-start text-[11px] text-white/70">
                        {message.time}
                      </span>
                    </div>
                  </div>
                ),
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={send}
              className="mt-6 flex items-center gap-2 rounded-full bg-white p-2 shadow-soft"
            >
              <button
                type="button"
                aria-label={t("إرفاق صورة")}
                onClick={() => fileRef.current?.click()}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-peach text-ink transition hover:bg-brand-soft"
              >
                <Paperclip className="size-5" strokeWidth={2} />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    const check = validateImageFile(file);
                    if (check.ok) {
                      setAttachment(file.name);
                    } else {
                      toast(
                        t(
                          check.reason === "type"
                            ? "اختار صورة بصيغة JPG أو PNG."
                            : "حجم الصورة أكبر من 5 ميجا، اختار صورة أصغر.",
                        ),
                        "info",
                      );
                    }
                  }
                  event.target.value = "";
                }}
              />
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={attachment ? attachment : t("اكتب رسالتك...")}
                aria-label={t("اكتب رسالتك...")}
                className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"
              />
              <button
                type="submit"
                aria-label={t("إرسال")}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_14px_24px_-14px_color-mix(in_srgb,var(--color-brand)_90%,transparent)] transition hover:bg-brand-dark active:scale-95"
              >
                <Send className="size-5 rtl:rotate-180" strokeWidth={2} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
