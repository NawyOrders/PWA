import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The handlers themselves are two lines each
vi.mock(import("@/lib/api"), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, forwardToTenant: vi.fn() };
});

import { forwardToTenant } from "@/lib/api";
import { GET as history } from "@/app/api/chatbot/route";
import { POST as send } from "@/app/api/chatbot/chat/route";

const forward = vi.mocked(forwardToTenant);

const INTERNAL_ORIGIN = "http://127.0.0.1:3000";
const HISTORY_URL = `${INTERNAL_ORIGIN}/api/chatbot`;
const CHAT_URL = `${INTERNAL_ORIGIN}/api/chatbot/chat`;
const TENANT_ORIGIN = "http://restaurant.nawyorders.com";

const ACCESS_TOKEN = "access-1";
const MESSAGE = "فين طلبي؟";

type Upstream = Awaited<ReturnType<typeof forwardToTenant>>;

function envelope(data: unknown, status = 200): unknown {
  return {
    statusCode: status,
    isSuccess: status >= 200 && status < 300,
    data,
    errors: status >= 200 && status < 300 ? null : { "Chat.Failed": "No." },
    timestamp: "2026-12-02T10:00:00.000Z",
  };
}

function upstream(
  options: { status?: number; body?: unknown; retryAfterSeconds?: number | null } = {},
): Upstream {
  return {
    status: options.status ?? 200,
    contentType: "application/json",
    body: options.body === undefined ? null : options.body,
    retryAfterSeconds: options.retryAfterSeconds ?? null,
  };
}

function authorization(token: string | null): Headers {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  return headers;
}

function get(url = HISTORY_URL, token: string | null = ACCESS_TOKEN): Request {
  return new Request(url, { method: "GET", headers: authorization(token) });
}

function post(
  body: BodyInit | null,
  { url = CHAT_URL, token = ACCESS_TOKEN }: { url?: string; token?: string | null } = {},
): Request {
  const headers = authorization(token);
  if (typeof body === "string") headers.set("content-type", "application/json");
  return new Request(url, { method: "POST", body, headers });
}

function json(body: unknown): string {
  return JSON.stringify(body);
}

beforeEach(() => {
  forward.mockReset();
  vi.unstubAllEnvs();
  vi.stubEnv("TENANT_ROOT_DOMAIN", "");
  vi.stubEnv("TENANT_API_BASE_URL_TEMPLATE", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the chatbot routes never cache and never invent a success", () => {
  it("leaves the render cache alone, because the config that used to opt out is now illegal", async () => {
    const routes = await Promise.all([
      import("@/app/api/chatbot/route"),
      import("@/app/api/chatbot/chat/route"),
    ]);

    // cacheComponents: true makes export const dynamic a build error
    for (const route of routes) expect(route).not.toHaveProperty("dynamic");
  });

  it("marks every answer no-store, including the refusals", async () => {
    forward.mockResolvedValue(upstream({ status: 500 }));

    const responses = await Promise.all([
      history(get()),
      send(post(json({ message: MESSAGE }))),
      history(get(HISTORY_URL, null)),
      send(post(json({ message: MESSAGE }), { token: null })),
    ]);

    for (const response of responses) {
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("content-type")).toBe("application/json");
    }
  });
});

describe("GET /api/chatbot", () => {
  it("refuses a request with no bearer token, without spending anything upstream", async () => {
    const response = await history(get(HISTORY_URL, null));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      statusCode: 401,
      isSuccess: false,
      errors: { "RefreshToken.Invalid": expect.any(String) },
    });
    expect(forward).not.toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("forwards the token and the method, and relays the envelope untouched", async () => {
    const body = envelope({ conversationId: "conv-1", messages: [] });
    forward.mockResolvedValue(upstream({ body }));

    const response = await history(get());

    expect(forward.mock.calls[0]?.[0]).toBe("/api/v1/chatbot");
    expect(forward.mock.calls[0]?.[1]).toMatchObject({
      method: "GET",
      token: ACCESS_TOKEN,
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(body);
  });

  it("accepts the bearer scheme in any case, since header names are case-insensitive", async () => {
    forward.mockResolvedValue(upstream({ body: envelope({ conversationId: null, messages: [] }) }));

    const request = new Request(HISTORY_URL, {
      method: "GET",
      headers: { authorization: "bearer access-1" },
    });
    const response = await history(request);

    expect(response.status).toBe(200);
    expect(forward.mock.calls[0]?.[1]).toMatchObject({ token: ACCESS_TOKEN });
  });

  it("treats a token over the ceiling as no session at all, rather than forwarding a blob", async () => {
    const response = await history(get(HISTORY_URL, "a".repeat(8193)));

    expect(response.status).toBe(401);
    expect(forward).not.toHaveBeenCalled();
  });

  it("resolves the tenant from the request host, like every other BFF route", async () => {
    forward.mockResolvedValue(upstream({ body: envelope({ conversationId: null, messages: [] }) }));

    await history(get(`${TENANT_ORIGIN}/api/chatbot`));

    expect(forward.mock.calls[0]?.[1]).toMatchObject({
      baseUrl: "https://restaurant.api.nawyorders.com",
    });
  });
});

describe("POST /api/chatbot/chat", () => {
  it("forwards exactly one message, dropping any other field the page might send", async () => {
    forward.mockResolvedValue(upstream({ body: envelope({ conversationId: "conv-1" }) }));

    const response = await send(
      post(json({ message: `  ${MESSAGE}  `, accessToken: "smuggled", role: "admin" })),
    );

    expect(forward.mock.calls[0]?.[0]).toBe("/api/v1/chatbot/chat");
    expect(forward.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      token: ACCESS_TOKEN,
      body: { message: MESSAGE },
    });
    expect((forward.mock.calls[0]?.[1]?.body as Record<string, unknown>).accessToken).toBeUndefined();
    expect(response.status).toBe(200);
  });

  it("refuses a body that is not JSON instead of throwing at the parse", async () => {
    const response = await send(post("<html>gateway timeout</html>"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ statusCode: 400, isSuccess: false });
    expect(forward).not.toHaveBeenCalled();
  });

  it("refuses an empty, blank or missing message", async () => {
    for (const body of [null, json({}), json({ message: "" }), json({ message: "   " })]) {
      const response = await send(post(body));
      expect(response.status).toBe(400);
    }
    expect(forward).not.toHaveBeenCalled();
  });

  it("refuses a message over the widget's own ceiling", async () => {
    const response = await send(post(json({ message: "a".repeat(2001) })));

    expect(response.status).toBe(400);
    expect(forward).not.toHaveBeenCalled();
  });

  it("keeps the tenant's refusal and its status, never turning it into a 200", async () => {
    for (const status of [409, 422, 502, 503, 504]) {
      forward.mockReset();
      const body = envelope(null, status);
      forward.mockResolvedValue(upstream({ status, body }));

      const response = await send(post(json({ message: MESSAGE })));

      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toEqual(body);
    }
  });

  it("passes 429 through with the tenant's Retry-After intact", async () => {
    forward.mockResolvedValue(
      upstream({ status: 429, body: envelope(null, 429), retryAfterSeconds: 180 }),
    );

    const response = await send(post(json({ message: MESSAGE })));

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("180");
  });

  it("never repeats a send: one request in, one upstream call out", async () => {
    forward.mockResolvedValue(upstream({ status: 503, body: envelope(null, 503) }));

    await send(post(json({ message: MESSAGE })));

    expect(forward).toHaveBeenCalledTimes(1);
  });

  it("does not log the message, the token or the reply", async () => {
    const spies = ["log", "info", "warn", "error", "debug"].map((name) =>
      vi.spyOn(console, name as "log").mockImplementation(() => undefined),
    );
    forward.mockResolvedValue(
      upstream({
        body: envelope({
          conversationId: "conv-1",
          messageId: "msg-1",
          reply: "super-secret-reply",
          toolsUsed: null,
        }),
      }),
    );

    await send(post(json({ message: "super-secret-message" }), { token: "super-secret-token" }));

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
