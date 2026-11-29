// The refresh-token cookie, kept out of the route handlers so the rules can be read and

import { MAX_TOKEN_LENGTH, REFRESH_TOKEN_LIFETIME_DAYS } from "@/lib/api";

export const REFRESH_COOKIE_NAME = "nawy_refresh";

// How long the cookie lives, in days, the same number the token behind it is documented
export const REFRESH_COOKIE_DAYS = REFRESH_TOKEN_LIFETIME_DAYS;

export type CookieValue = {
  name: string;
  value: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "strict" | "none";
  path: string;
  maxAge: number;
};

function cleanToken(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_TOKEN_LENGTH) return null;
  return trimmed;
}

// Written on a successful verify/refresh
export function refreshCookie(value: unknown, options: { secure: boolean }): CookieValue | null {
  const token = cleanToken(value);
  if (!token) return null;
  return {
    name: REFRESH_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: options.secure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: REFRESH_COOKIE_DAYS * 86_400,
  };
}

// Written on revoke, and on any failure that means "you are not signed in"
export function clearRefreshCookie(options: { secure: boolean }): CookieValue {
  return {
    name: REFRESH_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: options.secure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 0,
  };
}

// Secure cannot be a constant: next dev runs on http://localhost
export function shouldMarkSecure(url: string, forwardedProto: string | null = null): boolean {
  const forwarded = (forwardedProto ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (forwarded === "https") return true;

  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return true;
    return parsed.protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(parsed.hostname);
  } catch {
    // A relative path means "same origin as the page"; let the environment // decide
    return process.env.NODE_ENV === "production";
  }
}

// Reads one cookie out of a Cookie: header without pulling in a parser
export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      return cleanToken(decodeURIComponent(raw));
    } catch {
      return cleanToken(raw);
    }
  }
  return null;
}

// The Set-Cookie string a route handler sends
export function serializeCookie(cookie: CookieValue): string {
  const parts = [
    `${cookie.name}=${encodeURIComponent(cookie.value)}`,
    `Path=${cookie.path}`,
    `Max-Age=${cookie.maxAge}`,
    `SameSite=${cookie.sameSite === "lax" ? "Lax" : cookie.sameSite === "strict" ? "Strict" : "None"}`,
  ];
  if (cookie.httpOnly) parts.push("HttpOnly");
  if (cookie.secure) parts.push("Secure");
  // A cookie this app sets is never read by the app itself
  return parts.join("; ");
}

// The Set-Cookie lines for one cookie decision
export function cookieSetHeaders(cookie: CookieValue): string[] {
  if (cookie.maxAge !== 0) return [serializeCookie(cookie)];
  return [
    serializeCookie({ ...cookie, secure: true }),
    serializeCookie({ ...cookie, secure: false }),
  ];
}

// The envelope a caller gets when the app server itself has to refuse
export function envelopeError(status: number, code: string | null, message?: string): unknown {
  return {
    statusCode: status,
    isSuccess: false,
    data: null,
    errors: code ? { [code]: message ?? "" } : null,
    timestamp: new Date().toISOString(),
  };
}

// The void success /revoke answers with
export function envelopeVoid(status = 200): unknown {
  return {
    statusCode: status,
    isSuccess: true,
    data: null,
    errors: null,
    timestamp: new Date().toISOString(),
  };
}
