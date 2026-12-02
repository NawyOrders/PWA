// The logic behind /api/chatbot[*]: the same-origin BFF for the assistant
//
// The browser posts its in-memory bearer token here; this module forwards the
// call to the tenant API resolved from the request host, so the page never
// needs CORS from the tenant host. Tokens, messages and reply bodies are not
// logged anywhere.

import { forwardToTenant, MAX_TOKEN_LENGTH } from "@/lib/api";
import { CHATBOT_MAX_MESSAGE_LENGTH } from "@/lib/chatbot-api";
import { envelopeError, envelopeVoid } from "@/lib/auth-cookie";
import { bffRequest, type BffResult } from "@/lib/auth-bff";

const HISTORY_PATH = "/api/v1/chatbot";
const CHAT_PATH = "/api/v1/chatbot/chat";

type Upstream = Awaited<ReturnType<typeof forwardToTenant>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

// The customer's access token, taken only from this same-origin request
function bearerToken(request: Request): string | null {
  const header = (request.headers.get("authorization") ?? "").trim();
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim() ?? "";
  return token && token.length <= MAX_TOKEN_LENGTH ? token : null;
}

// The tenant's answer, status and envelope untouched; the BFF owns no cookie
function relay(upstream: Upstream): BffResult {
  const success = upstream.status >= 200 && upstream.status < 300;
  return {
    status: upstream.status,
    body:
      upstream.body === null
        ? success
          ? envelopeVoid(upstream.status)
          : envelopeError(upstream.status, null)
        : upstream.body,
    retryAfterSeconds: upstream.retryAfterSeconds,
    cookie: null,
  };
}

function unauthorized(): BffResult {
  return {
    status: 401,
    body: envelopeError(401, "RefreshToken.Invalid", "No access token was sent."),
    retryAfterSeconds: null,
    cookie: null,
  };
}

function invalidMessage(detail: string): BffResult {
  return {
    status: 400,
    body: envelopeError(400, "Validation.Failed", detail),
    retryAfterSeconds: null,
    cookie: null,
  };
}

// GET /api/v1/chatbot — the conversation so far
export async function bffChatbotHistory(request: Request): Promise<BffResult> {
  const token = bearerToken(request);
  if (!token) return unauthorized();

  const upstream = await forwardToTenant(HISTORY_PATH, {
    method: "GET",
    token,
    baseUrl: bffRequest({ url: request.url, headers: request.headers }).apiBaseUrl,
  });
  return relay(upstream);
}

// POST /api/v1/chatbot/chat — exactly one message, forwarded as { message }
export async function bffChatbotSend(request: Request, body: unknown): Promise<BffResult> {
  const token = bearerToken(request);
  if (!token) return unauthorized();
  if (!isRecord(body) || typeof body.message !== "string") {
    return invalidMessage("A message is required.");
  }

  const message = body.message.trim();
  if (!message) return invalidMessage("A message is required.");
  if (message.length > CHATBOT_MAX_MESSAGE_LENGTH) {
    return invalidMessage("The message is too long.");
  }

  const upstream = await forwardToTenant(CHAT_PATH, {
    method: "POST",
    body: { message },
    token,
    baseUrl: bffRequest({ url: request.url, headers: request.headers }).apiBaseUrl,
  });
  return relay(upstream);
}
