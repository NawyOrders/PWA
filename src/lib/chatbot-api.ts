// Customer chatbot client: history and one reply at a time.
// The AI runs on the server. This module only sends the user's message and
// returns the reply as opaque text; it never builds prompts or tool calls.

import { AppError, authorizedRequest } from "@/lib/api";

/** The longest message this client will send; the API contract sets no limit. */
export const CHATBOT_MAX_MESSAGE_LENGTH = 2000;

/** The model and its tool calls need longer than a plain API call. */
export const CHAT_TIMEOUT_MS = 60_000;

export type ChatbotHistoryMessage = {
  role: string | null;
  content: string | null;
  createdAt: string | null;
};

export type ChatbotHistory = {
  conversationId: string | null;
  messages: ChatbotHistoryMessage[];
};

export type ChatbotReply = {
  conversationId: string;
  messageId: string;
  /** Plain text, rendered as text, never as HTML. */
  reply: string | null;
  toolsUsed: string[] | null;
  createdAt: string | null;
};

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function historyFrom(data: unknown): ChatbotHistory {
  if (!data || typeof data !== "object") {
    throw new AppError({ kind: "envelope", status: 200 });
  }
  const record = data as Record<string, unknown>;
  const messages = Array.isArray(record.messages)
    ? record.messages
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .map((item) => ({
          role: text(item.role),
          content: text(item.content),
          createdAt: text(item.createdAt),
        }))
    : [];
  return {
    conversationId: text(record.conversationId),
    messages,
  };
}

function replyFrom(data: unknown): ChatbotReply {
  if (!data || typeof data !== "object") {
    throw new AppError({ kind: "envelope", status: 200 });
  }
  const record = data as Record<string, unknown>;
  const conversationId = text(record.conversationId);
  const messageId = text(record.messageId);
  if (!conversationId || !messageId) {
    throw new AppError({ kind: "envelope", status: 200 });
  }
  return {
    conversationId,
    messageId,
    reply: text(record.reply),
    toolsUsed: Array.isArray(record.toolsUsed)
      ? record.toolsUsed.filter((tool): tool is string => typeof tool === "string")
      : null,
    createdAt: text(record.createdAt),
  };
}

export const chatbotApi = {
  /**
   * The signed-in customer's conversation so far. The call is same-origin: the
   * BFF attaches the tenant host and forwards the bearer token, so the browser
   * never needs CORS from the tenant API.
   */
  history(token: string): Promise<ChatbotHistory> {
    return authorizedRequest<unknown>("/api/chatbot", {
      token,
      target: "local",
    }).then(historyFrom);
  },

  /**
   * Sends one message. Never replayed automatically: a retry could duplicate
   * the message, so the caller decides when to try again.
   */
  send(token: string, message: string): Promise<ChatbotReply> {
    return authorizedRequest<unknown>("/api/chatbot/chat", {
      token,
      method: "POST",
      body: { message: message.trim().slice(0, CHATBOT_MAX_MESSAGE_LENGTH) },
      timeoutMs: CHAT_TIMEOUT_MS,
      retry: false,
      target: "local",
    }).then(replyFrom);
  },
};

export const CHATBOT_ERROR_MESSAGES = {
  conflict: "المحادثة اتغيرت، جرب تبعت الرسالة تاني",
  validation: "الرسالة مش مناسبة، جرب تكتبها بشكل تاني",
  badGateway: "خدمة المساعد مش متاحة دلوقتي، جرب تاني بعد شوية",
  unavailable: "المساعد مشغول دلوقتي، جرب تاني بعد شوية",
  gatewayTimeout: "المساعد بياخد وقت طويل، جرب تاني",
  generic: "حصل مشكلة في المساعد، جرب تاني",
} as const;

/**
 * Arabic message key for any chatbot failure. The widget passes the result to
 * t(), so English gets its own entry instead of showing a raw server message.
 */
export function chatbotErrorMessageKey(error: unknown): string {
  if (!(error instanceof AppError)) return CHATBOT_ERROR_MESSAGES.generic;

  switch (error.status) {
    case 401:
      return "انتهت الجلسة، سجّل الدخول تاني";
    case 409:
      return CHATBOT_ERROR_MESSAGES.conflict;
    case 422:
      return CHATBOT_ERROR_MESSAGES.validation;
    case 429:
      return "الخدمة مشغولة دلوقتي، استنى شوية وجرب تاني";
    case 502:
      return CHATBOT_ERROR_MESSAGES.badGateway;
    case 503:
      return CHATBOT_ERROR_MESSAGES.unavailable;
    case 504:
      return CHATBOT_ERROR_MESSAGES.gatewayTimeout;
  }

  if (error.kind === "offline") return "مفيش اتصال بالإنترنت، جرب تاني";
  if (error.kind === "timeout") return "السيرفر بياخد وقت طويل، جرب تاني";
  if (error.kind === "rateLimited") return "الخدمة مشغولة دلوقتي، استنى شوية وجرب تاني";
  if (error.kind === "envelope") return "رد السيرفر مش مفهوم، جرب تاني";
  if (error.code === "Validation.Failed" || Object.keys(error.fieldErrors).length > 0) {
    return CHATBOT_ERROR_MESSAGES.validation;
  }
  return CHATBOT_ERROR_MESSAGES.generic;
}
