import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/api";
import { chatbotApi, CHATBOT_ERROR_MESSAGES } from "@/lib/chatbot-api";
import { CHAT_HEAD_STORAGE_KEY } from "@/lib/chat-head-position";

const app = vi.hoisted(() => ({
  loggedIn: true,
  ready: true,
  sessionStatus: "active" as "signed-out" | "active" | "refreshing" | "recovering",
  branding: null as { nameAr?: string | null } | null,
  dir: "rtl" as "rtl" | "ltr",
  openLoginPrompt: vi.fn(),
  getAccessToken: vi.fn<() => Promise<string | null>>(async () => "access-token"),
  t: (text: string, vars?: Record<string, string | number>) =>
    vars
      ? Object.entries(vars).reduce(
          (out, [key, value]) => out.replaceAll(`{${key}}`, String(value)),
          text,
        )
      : text,
}));

vi.mock("@/components/providers", () => ({
  useApp: () => app,
}));

vi.mock("@/lib/chatbot-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/chatbot-api")>();
  return {
    ...actual,
    chatbotApi: { history: vi.fn(), send: vi.fn() },
  };
});

import { ChatbotWidget } from "@/components/chatbot-widget";

const historyMock = vi.mocked(chatbotApi.history);
const sendMock = vi.mocked(chatbotApi.send);

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function openWidget() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "افتح المساعد سيرفو" }));
  return user;
}

beforeEach(() => {
  vi.clearAllMocks();
  app.loggedIn = true;
  app.ready = true;
  app.sessionStatus = "active";
  app.branding = null;
  app.dir = "rtl";
  app.getAccessToken.mockResolvedValue("access-token");
  Element.prototype.scrollIntoView = vi.fn();
  historyMock.mockResolvedValue({ conversationId: null, messages: [] });
});

describe("ChatbotWidget sign-in gate", () => {
  it("sends signed-out visitors to the login prompt instead of the API", async () => {
    app.loggedIn = false;
    render(<ChatbotWidget />);

    await openWidget();

    expect(app.openLoginPrompt).toHaveBeenCalledTimes(1);
    expect(historyMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "المساعد الذكي" })).not.toBeInTheDocument();
  });

  it("treats a leftover flag with no live session as signed out, and never calls the API", async () => {
    // The stored flag says "signed in", but there is no grant behind it
    app.loggedIn = true;
    app.sessionStatus = "signed-out";
    render(<ChatbotWidget />);

    await openWidget();

    expect(app.openLoginPrompt).toHaveBeenCalledTimes(1);
    expect(historyMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "المساعد الذكي" })).not.toBeInTheDocument();
  });

  it("does not send while the session is not active, and keeps the draft", async () => {
    app.sessionStatus = "recovering";
    render(<ChatbotWidget />);
    const user = await openWidget();

    const input = screen.getByRole("textbox", { name: "اكتب رسالتك..." });
    await user.type(input, "hello");
    await user.click(screen.getByRole("button", { name: "إرسال" }));

    expect(sendMock).not.toHaveBeenCalled();
    expect(historyMock).not.toHaveBeenCalled();
    expect(app.openLoginPrompt).toHaveBeenCalled();
    expect(input).toHaveValue("hello");
  });

  it("reports an expired session when no token is available", async () => {
    app.getAccessToken.mockResolvedValue(null);
    render(<ChatbotWidget />);

    await openWidget();

    expect(
      await screen.findByText("انتهت الجلسة، سجّل الدخول تاني"),
    ).toBeInTheDocument();
    expect(historyMock).not.toHaveBeenCalled();
  });
});

describe("ChatbotWidget chat head", () => {
  it("opens the panel on a tap", async () => {
    render(<ChatbotWidget />);

    const user = await openWidget();

    expect(await screen.findByRole("dialog", { name: "المساعد الذكي" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
  });

  it("treats a 20px drag as a drag, not a tap, and saves the new edge", async () => {
    localStorage.setItem(CHAT_HEAD_STORAGE_KEY, JSON.stringify({ edge: "start", y: 300 }));
    render(<ChatbotWidget />);
    const launcher = screen.getByRole("button", { name: "افتح المساعد سيرفو" });

    fireEvent.pointerDown(launcher, { pointerId: 1, button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(launcher, { pointerId: 1, clientX: 20, clientY: 20 });
    fireEvent.pointerUp(launcher, { pointerId: 1, clientX: 20, clientY: 20 });
    // A release normally emits a click as well; it must not open the panel
    fireEvent.click(launcher);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const saved = JSON.parse(localStorage.getItem(CHAT_HEAD_STORAGE_KEY) ?? "null") as {
      edge: string;
      y: number;
    };
    // 20px from the left is the "end" edge in RTL
    expect(saved.edge).toBe("end");
    expect(typeof saved.y).toBe("number");
  });

  it("closes on Escape and returns focus to the launcher", async () => {
    render(<ChatbotWidget />);
    const user = await openWidget();
    const launcher = screen.getByRole("button", { name: "افتح المساعد سيرفو" });

    expect(screen.getByRole("dialog", { name: "المساعد الذكي" })).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(launcher).toHaveFocus();
  });

  it("greets with the restaurant's Arabic name", async () => {
    app.branding = { nameAr: "كرم الشام" };
    render(<ChatbotWidget />);

    await openWidget();

    expect(
      await screen.findByText("أهلاً، أنا سيرفو، مساعدك في كرم الشام"),
    ).toBeInTheDocument();
  });

  it("falls back to مطعمنا when the restaurant has no Arabic name", async () => {
    app.branding = null;
    render(<ChatbotWidget />);

    await openWidget();

    expect(
      await screen.findByText("أهلاً، أنا سيرفو، مساعدك في مطعمنا"),
    ).toBeInTheDocument();
  });
});

describe("ChatbotWidget conversation", () => {
  it("loads the history when the panel opens", async () => {
    historyMock.mockResolvedValue({
      conversationId: "conv-1",
      messages: [
        { role: "user", content: "مرحبا", createdAt: "2026-12-02T09:00:00Z" },
        { role: "assistant", content: "أهلاً بيك", createdAt: "2026-12-02T09:00:05Z" },
      ],
    });
    render(<ChatbotWidget />);

    await openWidget();

    expect(await screen.findByText("أهلاً بيك")).toBeInTheDocument();
    expect(screen.getByText("مرحبا")).toBeInTheDocument();
    expect(historyMock).toHaveBeenCalledWith("access-token");
  });

  it("disables send while pending and renders the reply as text", async () => {
    const pendingReply = deferred<Awaited<ReturnType<typeof chatbotApi.send>>>();
    sendMock.mockReturnValueOnce(pendingReply.promise);
    render(<ChatbotWidget />);
    const user = await openWidget();

    await user.type(screen.getByRole("textbox", { name: "اكتب رسالتك..." }), "فين طلبي؟");
    await user.click(screen.getByRole("button", { name: "إرسال" }));

    expect(screen.getByText("المساعد بيكتب…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "إرسال" })).toBeDisabled();

    pendingReply.resolve({
      conversationId: "conv-1",
      messageId: "msg-2",
      reply: "طلبك في الطريق",
      toolsUsed: null,
      createdAt: "2026-12-02T09:01:00Z",
    });

    expect(await screen.findByText("طلبك في الطريق")).toBeInTheDocument();
    expect(screen.queryByText("المساعد بيكتب…")).not.toBeInTheDocument();
    expect(sendMock).toHaveBeenCalledWith("access-token", "فين طلبي؟");
  });

  it("renders HTML in a reply as literal text", async () => {
    sendMock.mockResolvedValueOnce({
      conversationId: "conv-1",
      messageId: "msg-3",
      reply: "<b>مرحبا</b>",
      toolsUsed: null,
      createdAt: "2026-12-02T09:02:00Z",
    });
    render(<ChatbotWidget />);
    const user = await openWidget();

    await user.type(screen.getByRole("textbox", { name: "اكتب رسالتك..." }), "قول أهلاً");
    await user.click(screen.getByRole("button", { name: "إرسال" }));

    expect(await screen.findByText("<b>مرحبا</b>")).toBeInTheDocument();
    expect(document.querySelector("b")).toBeNull();
  });

  it("keeps the failed message and retries it only when asked", async () => {
    sendMock.mockRejectedValueOnce(new AppError({ kind: "server", status: 502 }));
    sendMock.mockResolvedValueOnce({
      conversationId: "conv-1",
      messageId: "msg-4",
      reply: "وصلت الرسالة",
      toolsUsed: null,
      createdAt: "2026-12-02T09:03:00Z",
    });
    render(<ChatbotWidget />);
    const user = await openWidget();

    await user.type(screen.getByRole("textbox", { name: "اكتب رسالتك..." }), "hello");
    await user.click(screen.getByRole("button", { name: "إرسال" }));

    expect(
      await screen.findByText(CHATBOT_ERROR_MESSAGES.badGateway),
    ).toBeInTheDocument();
    // The send failed once; nothing was retried automatically.
    expect(sendMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "حاول مرة أخرى" }));

    expect(await screen.findByText("وصلت الرسالة")).toBeInTheDocument();
    expect(sendMock).toHaveBeenCalledTimes(2);
    // The user's message appears once, not again after the retry.
    await waitFor(() => expect(screen.getAllByText("hello")).toHaveLength(1));
  });
});

describe("ChatbotWidget phone placement", () => {
  it("floats over every screen when the viewport has room", () => {
    render(<ChatbotWidget />);

    const launcher = screen.getByRole("button", { name: "افتح المساعد سيرفو" });
    expect(launcher.className).not.toContain("hidden");
    expect(launcher.className).toContain("grid");
  });

  it("keeps the launcher off phones outside the home screen, and keeps it for wide screens", async () => {
    render(<ChatbotWidget mobileHomeOnly />);

    const launcher = screen.getByRole("button", { name: "افتح المساعد سيرفو" });
    expect(launcher.className).toContain("hidden");
    expect(launcher.className).toContain("lg:grid");

    const user = await openWidget();
    expect(user).toBeTruthy();
    const panel = await screen.findByRole("dialog", { name: "المساعد الذكي" });
    expect(panel.className).toContain("hidden");
    expect(panel.className).toContain("lg:flex");
  });
});
