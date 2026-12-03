import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppError,
  TENANT_API_BASE_URL_ENV,
  TENANT_API_BASE_URL_SERVER_ENV,
  authorizedRequest,
} from "@/lib/api";
import {
  CHATBOT_ERROR_MESSAGES,
  CHAT_TIMEOUT_MS,
  chatbotApi,
  chatbotErrorMessageKey,
} from "@/lib/chatbot-api";
import { translate } from "@/lib/i18n";

// Wrap the real helper so one test can read the options send() builds
vi.mock(import("@/lib/api"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    // The spy keeps the real generic signature, so callers stay type-checked
    authorizedRequest: vi.fn(actual.authorizedRequest) as unknown as typeof actual.authorizedRequest,
  };
});

const BASE = "https://tenant.test";

function envelopeObj(data: unknown, options: { statusCode?: number; isSuccess?: boolean } = {}) {
  return {
    statusCode: options.statusCode ?? 200,
    isSuccess: options.isSuccess ?? true,
    data,
    errors: null,
    timestamp: "2026-12-02T10:00:00Z",
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function problemResponse(status: number, title: string) {
  return new Response(JSON.stringify({ status, title }), {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

const fetchMock = vi.fn();
const authorized = vi.mocked(authorizedRequest);

beforeEach(() => {
  fetchMock.mockReset();
  authorized.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv(TENANT_API_BASE_URL_ENV, BASE);
  vi.stubEnv(TENANT_API_BASE_URL_SERVER_ENV, "");
  vi.stubEnv("TENANT_ROOT_DOMAIN", "");
  vi.stubEnv("TENANT_API_BASE_URL_TEMPLATE", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function callAt(index: number): { url: string; init: RequestInit } {
  const [url, init] = fetchMock.mock.calls[index] as [string, RequestInit];
  return { url, init };
}

describe("chatbotApi.history", () => {
  it("reads the envelope and sends the bearer token", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        envelopeObj({
          conversationId: "conv-1",
          messages: [
            { role: "user", content: "مرحبا", createdAt: "2026-12-02T09:00:00Z" },
            { role: "assistant", content: "أهلاً بيك", createdAt: "2026-12-02T09:00:05Z" },
          ],
        }),
      ),
    );

    const history = await chatbotApi.history("access-token");

    expect(history.conversationId).toBe("conv-1");
    expect(history.messages).toHaveLength(2);
    expect(history.messages[1]).toEqual({
      role: "assistant",
      content: "أهلاً بيك",
      createdAt: "2026-12-02T09:00:05Z",
    });

    const { url, init } = callAt(0);
    // Same-origin BFF: the browser never calls the tenant host directly
    expect(url).toBe("/api/chatbot");
    expect(init.method).toBe("GET");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer access-token");
  });

  it("turns a failed envelope into an AppError", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(envelopeObj(null, { isSuccess: false, statusCode: 401 }), 401),
    );

    await expect(chatbotApi.history("dead-token")).rejects.toBeInstanceOf(AppError);
  });
});

describe("chatbotApi.send", () => {
  it("posts the message and returns the plain reply", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        envelopeObj({
          conversationId: "conv-1",
          messageId: "msg-2",
          reply: "الطلب رقم 123 في الطريق",
          toolsUsed: ["order-status"],
          createdAt: "2026-12-02T09:01:00Z",
        }),
      ),
    );

    const reply = await chatbotApi.send("access-token", "فين طلبي؟");

    expect(reply.reply).toBe("الطلب رقم 123 في الطريق");
    expect(reply.toolsUsed).toEqual(["order-status"]);

    const { url, init } = callAt(0);
    expect(url).toBe("/api/chatbot/chat");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer access-token");
    expect(JSON.parse(String(init.body))).toEqual({ message: "فين طلبي؟" });
  });

  it("gives the model 60 seconds and never replays the call", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        envelopeObj({ conversationId: "conv-1", messageId: "msg-2", reply: "ok" }),
      ),
    );

    await chatbotApi.send("access-token", "hello");

    expect(CHAT_TIMEOUT_MS).toBe(60_000);
    expect(authorized).toHaveBeenCalledWith(
      "/api/chatbot/chat",
      expect.objectContaining({ timeoutMs: 60_000, retry: false }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not replay a failed send", async () => {
    // A cold-start 404 is the one failure the shared client normally retries.
    fetchMock.mockResolvedValueOnce(problemResponse(404, "Tenant host not found"));

    await expect(chatbotApi.send("access-token", "hello")).rejects.toBeInstanceOf(AppError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a reply envelope without an id", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(envelopeObj({ conversationId: null, reply: "no ids" })),
    );

    await expect(chatbotApi.send("access-token", "hello")).rejects.toBeInstanceOf(AppError);
  });
});

describe("chatbotErrorMessageKey", () => {
  it.each([
    [409, CHATBOT_ERROR_MESSAGES.conflict],
    [422, CHATBOT_ERROR_MESSAGES.validation],
    [502, CHATBOT_ERROR_MESSAGES.badGateway],
    [503, CHATBOT_ERROR_MESSAGES.unavailable],
    [504, CHATBOT_ERROR_MESSAGES.gatewayTimeout],
  ])("maps %i to its own Arabic message", (status, expected) => {
    expect(chatbotErrorMessageKey(new AppError({ kind: "server", status }))).toBe(expected);
  });

  it("maps offline, timeout and unknown failures without raw server text", () => {
    expect(chatbotErrorMessageKey(new AppError({ kind: "offline", status: 0 }))).toBe(
      "مفيش اتصال بالإنترنت، جرب تاني",
    );
    expect(chatbotErrorMessageKey(new AppError({ kind: "timeout", status: 0 }))).toBe(
      "السيرفر بياخد وقت طويل، جرب تاني",
    );
    expect(chatbotErrorMessageKey(new Error("SqlException: secret"))).toBe(
      CHATBOT_ERROR_MESSAGES.generic,
    );
  });

  it("maps the validation code and field errors to the validation message", () => {
    expect(
      chatbotErrorMessageKey(
        new AppError({ kind: "validation", status: 200, code: "Validation.Failed" }),
      ),
    ).toBe(CHATBOT_ERROR_MESSAGES.validation);
    expect(
      chatbotErrorMessageKey(
        new AppError({ kind: "validation", status: 200, fieldErrors: { message: "raw server text" } }),
      ),
    ).toBe(CHATBOT_ERROR_MESSAGES.validation);
  });

  it("has an English entry for every chatbot message", () => {
    const keys = [
      ...Object.values(CHATBOT_ERROR_MESSAGES),
      "انتهت الجلسة، سجّل الدخول تاني",
      "مفيش اتصال بالإنترنت، جرب تاني",
      "السيرفر بياخد وقت طويل، جرب تاني",
      "الخدمة مشغولة دلوقتي، استنى شوية وجرب تاني",
      "رد السيرفر مش مفهوم، جرب تاني",
    ];
    for (const key of keys) {
      expect(/[\u0600-\u06FF]/.test(key)).toBe(true);
      expect(translate("en", key)).not.toBe(key);
    }
  });
});
