// The logic behind /api/auth/*, the thin BFF the integration guide asks for

import {
  clearRefreshCookie,
  cookieSetHeaders,
  envelopeError,
  envelopeVoid,
  refreshCookie,
  shouldMarkSecure,
  type CookieValue,
} from "@/lib/auth-cookie";
import { forwardToTenant } from "@/lib/api";
import { tenantApiBaseUrl, tenantSlugFromHost } from "@/lib/tenant";

export type BffResult = {
  status: number;
  body: unknown;
  /** Present on 429, where the number is the only honest countdown. */
  retryAfterSeconds: number | null;
  /** Cookie to write: a rotated token, or an expired one to clear. */
  cookie: CookieValue | null;
};

// What every handler knows about the call it is answering
type BffRequest = {
  origin: string;
  forwardedProto?: string | null;
  // Tenant API host resolved from this request's Host, when it has one
  apiBaseUrl?: string;
};

type Upstream = Awaited<ReturnType<typeof forwardToTenant>>;

const OTP_REQUEST_PATH = "/api/v1/auth/otp/request";
const VERIFY_PATH = "/api/v1/auth/otp/verify";
const REFRESH_PATH = "/api/v1/auth/refresh";
const REVOKE_PATH = "/api/v1/auth/revoke";
const PROFILE_PATH = "/api/v1/account/profile";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

// The API's data object, when the answer really is a success envelope
function envelopeData(upstream: Upstream): Record<string, unknown> | null {
  const body = upstream.body;
  if (!isRecord(body)) return null;
  if (body.isSuccess !== true) return null;
  const data = body.data;
  return isRecord(data) ? data : null;
}

// Takes any refresh token out of an envelope body
function scrub(body: unknown): unknown {
  if (!isRecord(body) || !isRecord(body.data)) return body;

  let data = body.data;
  if ("refreshToken" in data) {
    const { refreshToken: _hidden, ...visible } = data;
    data = visible;
  }
  // /account/profile nests the rotated pair under data.session
  if (isRecord(data.session) && "refreshToken" in data.session) {
    const { refreshToken: _hidden, ...session } = data.session;
    data = { ...data, session };
  }

  return data === body.data ? body : { ...body, data };
}

// Rebuilds the answer with the refresh token taken out of it
function relay(upstream: Upstream, cookie: CookieValue | null): BffResult {
  const body = upstream.body;
  const success = upstream.status >= 200 && upstream.status < 300;
  return {
    status: upstream.status,
    // An empty success (204) still has to answer with the envelope the client // reads
    body: body === null ? (success ? envelopeVoid(upstream.status) : envelopeError(upstream.status, null)) : scrub(body),
    retryAfterSeconds: upstream.retryAfterSeconds,
    cookie,
  };
}

function badRequest(): BffResult {
  return {
    status: 400,
    body: envelopeError(400, "Validation.Failed", "Request body must be a JSON object."),
    retryAfterSeconds: null,
    cookie: null,
  };
}

// /otp/request → relay the anonymous challenge request
export async function bffRequestOtp(input: BffRequest & { body: unknown }): Promise<BffResult> {
  if (!isRecord(input.body)) return badRequest();
  const { phoneNumber, channel } = input.body;
  if (typeof phoneNumber !== "string" || !phoneNumber.trim()) {
    return {
      status: 400,
      body: envelopeError(400, "Validation.Failed", "A phone number is required."),
      retryAfterSeconds: null,
      cookie: null,
    };
  }

  const forwarded: Record<string, unknown> = { phoneNumber: phoneNumber.trim().slice(0, 32) };
  if (typeof channel === "string" && channel.trim()) forwarded.channel = channel.trim().slice(0, 16);

  const upstream = await forwardToTenant(OTP_REQUEST_PATH, {
    body: forwarded,
    baseUrl: input.apiBaseUrl,
  });
  return relay(upstream, null);
}

// /otp/verify → store the token, hide it
export async function bffVerify(input: BffRequest & { body: unknown }): Promise<BffResult> {
  if (!isRecord(input.body)) return badRequest();
  const secure = shouldMarkSecure(input.origin, input.forwardedProto ?? null);
  // The live contract is closed to extra fields and carries only these two
  const { challengeId, code } = input.body;

  const upstream = await forwardToTenant(VERIFY_PATH, {
    body: { challengeId, code },
    baseUrl: input.apiBaseUrl,
  });
  const data = upstream.status === 200 ? envelopeData(upstream) : null;
  const stored = data ? refreshCookie(data.refreshToken, { secure }) : null;
  if (!data) return relay(upstream, null);

  // A success that carries no refresh token is not a session the app can keep
  if (!stored) return { ...relay(upstream, null), status: 502 };

  return relay(upstream, stored);
}

// /refresh → read the cookie, rotate it atomically
export async function bffRefresh(
  input: BffRequest & { token: string | null },
): Promise<BffResult> {
  const secure = shouldMarkSecure(input.origin, input.forwardedProto ?? null);
  if (!input.token) {
    return {
      status: 401,
      body: envelopeError(401, "RefreshToken.Invalid", "No session cookie was sent."),
      retryAfterSeconds: null,
      // Nothing to rotate, but an old cookie must not linger either.
      cookie: clearRefreshCookie({ secure }),
    };
  }

  const upstream = await forwardToTenant(REFRESH_PATH, {
    body: { refreshToken: input.token },
    baseUrl: input.apiBaseUrl,
  });
  const data = upstream.status === 200 ? envelopeData(upstream) : null;
  const rotated = data ? refreshCookie(data.refreshToken, { secure }) : null;
  if (!data) {
    // Any 401 here means the family is gone, expired, revoked, or reuse // detected
    const clear = upstream.status === 401 ? clearRefreshCookie({ secure }) : null;
    return relay(upstream, clear);
  }
  if (!rotated) return { ...relay(upstream, null), status: 502 };

  return relay(upstream, rotated);
}

// /account/profile → finish the account the OTP login proved
export async function bffCompleteProfile(
  input: BffRequest & { token: string | null; body: unknown },
): Promise<BffResult> {
  const secure = shouldMarkSecure(input.origin, input.forwardedProto ?? null);
  if (!isRecord(input.body)) return badRequest();
  if (!input.token) {
    return {
      status: 401,
      body: envelopeError(401, "RefreshToken.Invalid", "No access token was sent."),
      retryAfterSeconds: null,
      cookie: null,
    };
  }

  const { accessToken: _dropped, ...profile } = input.body;
  const upstream = await forwardToTenant(PROFILE_PATH, {
    body: profile,
    token: input.token,
    baseUrl: input.apiBaseUrl,
  });
  const data = upstream.status === 200 ? envelopeData(upstream) : null;
  const session = data && isRecord(data.session) ? data.session : null;
  const stored = session ? refreshCookie(session.refreshToken, { secure }) : null;
  if (!data || !session) return relay(upstream, null);

  // A success with no refresh token is not a session the app can keep.
  if (!stored) return { ...relay(upstream, null), status: 502 };

  return relay(upstream, stored);
}

// /revoke → always drop the cookie
export async function bffRevoke(
  input: BffRequest & { token: string | null },
): Promise<BffResult> {
  const secure = shouldMarkSecure(input.origin, input.forwardedProto ?? null);
  if (!input.token) {
    // Nothing to revoke is already logged out, which is what the caller wanted
    return {
      status: 200,
      body: envelopeVoid(),
      retryAfterSeconds: null,
      cookie: clearRefreshCookie({ secure }),
    };
  }

  const upstream = await forwardToTenant(REVOKE_PATH, {
    body: { refreshToken: input.token, reason: "User logged out" },
    baseUrl: input.apiBaseUrl,
  });
  return relay(upstream, clearRefreshCookie({ secure }));
}

// One-time adoption for a session stored by an older build
export async function bffAttach(input: BffRequest & { body: unknown }): Promise<BffResult> {
  const secure = shouldMarkSecure(input.origin, input.forwardedProto ?? null);
  const token = isRecord(input.body) ? input.body.refreshToken : null;
  const cookie = refreshCookie(token, { secure });
  if (!cookie) return badRequest();
  return { status: 204, body: null, retryAfterSeconds: null, cookie };
}

export type { CookieValue };

// The two facts about an incoming call that the cookie rules need
export function bffRequest(input: { url: string; headers: Headers }): BffRequest {
  const host = input.headers.get("host") ?? hostFromUrl(input.url);
  const slug = tenantSlugFromHost(host);
  return {
    origin: input.url,
    forwardedProto: input.headers.get("x-forwarded-proto"),
    apiBaseUrl: slug ? (tenantApiBaseUrl(slug) ?? undefined) : undefined,
  };
}

function hostFromUrl(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

// Turns a BffResult into the response the browser gets
export function bffResponse(result: BffResult): Response {
  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  headers.set("Cache-Control", "no-store");
  if (result.retryAfterSeconds !== null) headers.set("Retry-After", String(result.retryAfterSeconds));
  if (result.cookie) {
    for (const line of cookieSetHeaders(result.cookie)) headers.append("Set-Cookie", line);
  }

  if (result.status === 204 || result.body === null) {
    return new Response(null, { status: result.status, headers });
  }
  return new Response(JSON.stringify(result.body), { status: result.status, headers });
}
