// Typed customer-side client for the NawyOrders Tenant API

import { getRuntimeTenantApiBaseUrl } from "@/lib/runtime-tenant";
import { normalizeReferralCode } from "@/lib/referral";

// Configuration

// There is deliberately no default tenant host
export const DEFAULT_TENANT_API_BASE_URL = "";

// The browser-visible name
export const TENANT_API_BASE_URL_ENV = "NEXT_PUBLIC_TENANT_API_BASE_URL";

// The guide's own name for the same setting
export const TENANT_API_BASE_URL_SERVER_ENV = "TENANT_API_BASE_URL";

// The base URL this browser tab was rendered for, then the deploy's own variables
function configuredTenantBaseUrl(): string {
  const runtime = getRuntimeTenantApiBaseUrl();
  if (runtime) return runtime;
  const publicValue = (process.env[TENANT_API_BASE_URL_ENV] ?? "").trim();
  return publicValue || (process.env[TENANT_API_BASE_URL_SERVER_ENV] ?? "").trim();
}

// Trailing slashes are stripped so ${base}${path} can never become //api
export function apiBaseUrl(): string {
  return configuredTenantBaseUrl().replace(/\/+$/, "");
}

// Joins a base URL and an endpoint path without ever producing a double slash
export function joinApiUrl(baseUrl: string, path: string): string {
  const base = (baseUrl ?? "").trim().replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
}

// The configured base URL, or the path itself when no backend is configured
export function apiUrl(path: string): string {
  return joinApiUrl(apiBaseUrl(), path);
}

// True when this request has a tenant API to talk to
export function apiConfigured(): boolean {
  if (configuredTenantBaseUrl() !== "") return true;
  return Boolean(
    (process.env.TENANT_ROOT_DOMAIN ?? "").trim() &&
      (process.env.TENANT_API_BASE_URL_TEMPLATE ?? "").trim(),
  );
}

// Where the auth calls actually go
export type AuthTransport = "live" | "mock" | "demo";

// AUTH_MOCK=true (or its NEXT_PUBLIC_ twin
export function authMockRequested(): boolean {
  const flag = process.env.NEXT_PUBLIC_AUTH_MOCK ?? process.env.AUTH_MOCK ?? "";
  return flag.trim().toLowerCase() === "true";
}

export function authTransport(): AuthTransport {
  if (process.env.NODE_ENV !== "production" && authMockRequested()) return "mock";
  return apiConfigured() ? "live" : "demo";
}

// Contract types

export type ApiResponse<T> = {
  statusCode: number;
  isSuccess: boolean;
  data: T | null;
  errors: Record<string, string> | null;
  timestamp?: string;
};

// ASP.NET's non-enveloped error shape, used by tenant-resolution failures
export type ProblemDetails = {
  status?: number;
  title?: string;
  detail?: string;
  instance?: string;
  errors?: Record<string, string> | null;
};

// One day in a branch's weekly schedule, as /api/v1/Branding reports it
export type RestaurantBranchWorkingHour = {
  dayOfWeek?: string | null;
  isClosed?: boolean;
  openTime?: string | null;
  closeTime?: string | null;
  closesNextDay?: boolean;
};

/** A customer-selectable delivery area and its fixed fee for one branch. */
export type RestaurantBranchDeliveryArea = {
  deliveryAreaId?: string | null;
  nameAr?: string | null;
  nameEn?: string | null;
  deliveryFee?: number | null;
};

// An active branch from /api/v1/Branding
export type RestaurantBranch = {
  branchId?: string | null;
  nameAr?: string | null;
  nameEn?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  // Open or TemporarilyClosed
  status?: string | null;
  isPrimary?: boolean;
  sortOrder?: number | null;
  workingHours?: RestaurantBranchWorkingHour[] | null;
  deliveryAreas?: RestaurantBranchDeliveryArea[] | null;
};

export type RestaurantBranding = {
  tenantId?: string | null;
  nameAr?: string | null;
  nameEn?: string | null;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  surfaceColor?: string | null;
  textOnPrimaryColor?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  whatsAppUrl?: string | null;
  messengerUrl?: string | null;
  socialLinks?: Record<string, string> | null;
  eTag?: string | null;
  // Loyalty opt-in gate: every loyalty surface stays hidden unless this is exactly true
  isLoyaltyEnabled?: boolean;
  branches?: RestaurantBranch[] | null;
};

export type OtpChannel = "sms" | "whatsapp";

// The two purposes the customer screen offers
export type OtpPurpose = "Login" | "Registration";

// POST /api/v1/auth/otp/request → data
export type RequestOtpData = {
  challengeId: string;
  expiresAtUtc: string;
  expiresInSeconds: number;
  devOtpCode: string | null;
};

// Which screen the API says to show after authentication
export type CustomerNextStep = "CompleteProfile" | "Home";

// POST /api/v1/auth/otp/verify → data, exactly as the API returns it
export type CustomerLoginData = {
  customerId: string;
  phoneNumber: string;
  fullName: string | null;
  email: string | null;
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  expiresAtUtc: string;
  refreshToken: string;
  /** Present on the deployed API; absent from the guide's older sample. */
  isNewCustomer?: boolean;
  isPhoneVerified?: boolean;
  isEmailVerified?: boolean;
  profileCompleted?: boolean;
  nextStep?: CustomerNextStep;
};

// What the app is allowed to hold after a verify
export type CustomerSessionPayload = Omit<CustomerLoginData, "refreshToken">;

// POST /api/v1/auth/refresh → data
export type RefreshData = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  expiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string | null;
};

// Same reasoning: the rotated token lands in the cookie, not in the page
export type TokenPair = Omit<RefreshData, "refreshToken">;

// GET /api/v1/account/me and the profile half of /account/profile
export type CustomerProfileData = {
  customerId: string;
  phoneNumber: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  email: string | null;
  isPhoneVerified: boolean;
  isEmailVerified: boolean;
  profileCompleted: boolean;
  nextStep: CustomerNextStep;
};

// POST /api/v1/account/profile → data
export type CompleteProfileData = {
  profile: CustomerProfileData;
  session: TokenPair;
};

// Kept as an alias so callers can name the challenge whatever reads best
export type OtpChallenge = RequestOtpData;

// The one error shape

export type AppErrorKind =
  | "offline"
  | "timeout"
  | "validation"
  | "unauthorized"
  | "notFound"
  | "conflict"
  | "rateLimited"
  | "server"
  | "envelope";

/** Every place a tenant-host failure can show up, as one code per case. */
export type AuthErrorCode =
  | "Tenant.Unresolved"
  | "Tenant.Conflicting"
  | "Tenant.NotFound"
  | "Customer.ChallengeNotFound"
  | "Customer.NotFoundByPhone"
  | "Customer.OtpAlreadyUsed"
  | "Customer.OtpMaxAttemptsExceeded"
  | "Customer.Blocked"
  | "Customer.Inactive"
  | "Customer.InvalidPhoneNumber"
  | "Customer.InvalidOtpCode"
  | "Customer.OtpExpired"
  | "Auth.InvalidPurpose"
  | "Auth.InvalidChannel"
  | "Auth.InactiveAccount"
  | "Auth.OtpRateLimitExceeded"
  | "Validation.Failed"
  | "RateLimit.Exceeded"
  | "RefreshToken.Invalid"
  | "RefreshToken.Expired"
  | "RefreshToken.Revoked"
  | "RefreshToken.CompromisedReuse"
  | "RefreshToken.AlreadyRevoked"
  | "RefreshToken.ExclusiveOwnerViolation";

// Error thrown for every failed API interaction, network level or envelope
export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly status: number;
  // Domain code from the response, Tenant.*/Customer.*/RefreshToken.*
  readonly code: AuthErrorCode | null;
  /** Validation failures keyed by the API's PascalCase property names. */
  readonly fieldErrors: Record<string, string>;
  // Retry-After from a 429, in whole seconds
  readonly retryAfterSeconds: number | null;
  // ProblemDetails.detail, for the console only
  readonly problemDetail: string | null;

  constructor(options: {
    kind: AppErrorKind;
    status: number;
    code?: AuthErrorCode | null;
    fieldErrors?: Record<string, string>;
    retryAfterSeconds?: number | null;
    problemDetail?: string | null;
  }) {
    super(options.code ?? options.kind);
    this.name = "AppError";
    this.kind = options.kind;
    this.status = options.status;
    this.code = options.code ?? null;
    this.fieldErrors = options.fieldErrors ?? {};
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.problemDetail = options.problemDetail ?? null;
  }
}

// The class was called ApiError before the code catalog existed
export const ApiError = AppError;
export type ApiError = AppError;

// Retry-After is either a delay in seconds or an HTTP date
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;

  if (/^\d+$/.test(raw)) {
    const seconds = Number(raw);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }

  // The alternative is an HTTP date
  if (!/[a-z]{3}/i.test(raw)) return null;
  const at = Date.parse(raw);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

// How long to wait before retrying a rate-limited call
export function retryBackoffSeconds(error: unknown, defaultSeconds = 30): number | null {
  if (!(error instanceof AppError) || error.kind !== "rateLimited") return null;
  if (error.retryAfterSeconds !== null) return error.retryAfterSeconds;
  return Math.max(1, defaultSeconds);
}

// One Arabic message per code

// Every code in the guide's catalog, mapped to the message the customer reads *and* the
export const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  "Tenant.Unresolved": "المتجر مش متاح على السيرفر، جرب تاني بعد شوية",
  "Tenant.Conflicting": "إعداد المتجر غير صحيح على السيرفر، جرب تاني بعد شوية",
  "Tenant.NotFound": "المتجر مش موجود على السيرفر، جرب تاني بعد شوية",
  "Customer.ChallengeNotFound": "انتهت صلاحية الكود، اطلب كود جديد",
  "Customer.NotFoundByPhone": "مفيش حساب بالموبيل ده، سجّل حساب جديد",
  "Customer.OtpAlreadyUsed": "الكود ده اتستخدم خلاص، اطلب كود جديد",
  "Customer.OtpMaxAttemptsExceeded": "عدد محاولات زايد، اطلب كود جديد",
  "Customer.Blocked": "الحساب ده موقوف، كلم خدمة العملاء",
  "Customer.Inactive": "الحساب ده متقفل حاليًا، كلم خدمة العملاء",
  "Customer.InvalidPhoneNumber": "رقم الموبايل غير صحيح",
  "Customer.InvalidOtpCode": "الكود غير صحيح، جرب تاني",
  "Customer.OtpExpired": "انتهت صلاحية الكود، اطلب كود جديد",
  "Auth.InvalidPurpose": "طلب غير صحيح، جرب تاني",
  "Auth.InvalidChannel": "طلب غير صحيح، جرب تاني",
  "Auth.InactiveAccount": "الحساب ده متقفل حاليًا، كلم خدمة العملاء",
  "Auth.OtpRateLimitExceeded": "عدد محاولات زايد، استنى شوية وجرب تاني",
  "Validation.Failed": "بيانات الطلب غير صحيحة",
  "RateLimit.Exceeded": "الخدمة مشغولة دلوقتي، استنى شوية وجرب تاني",
  "RefreshToken.Invalid": "انتهت الجلسة، سجّل الدخول تاني",
  "RefreshToken.Expired": "انتهت الجلسة، سجّل الدخول تاني",
  "RefreshToken.Revoked": "انتهت الجلسة، سجّل الدخول تاني",
  "RefreshToken.CompromisedReuse": "انتهت الجلسة، سجّل الدخول تاني",
  "RefreshToken.AlreadyRevoked": "تم تسجيل الخروج",
  "RefreshToken.ExclusiveOwnerViolation": "انتهت الجلسة، سجّل الدخول تاني",
};

// Input-validation failures arrive with the C# property names (PhoneNumber, Code
export const AUTH_FIELD_MESSAGES: Record<string, string> = {
  PhoneNumber: "رقم الموبايل غير صحيح",
  Code: "الكود غير صحيح، جرب تاني",
  ChallengeId: "انتهت صلاحية الكود، اطلب كود جديد",
  FullName: "اكتب اسمك بالكامل",
  Purpose: "طلب غير صحيح، جرب تاني",
  Channel: "طلب غير صحيح، جرب تاني",
  RefreshToken: "انتهت الجلسة، سجّل الدخول تاني",
};

/** Which form field a validation key belongs to. */
export type AuthFieldTarget = "phone" | "code" | "name" | "channel" | "none";

export const AUTH_FIELD_TARGETS: Record<string, AuthFieldTarget> = {
  PhoneNumber: "phone",
  Code: "code",
  ChallengeId: "code",
  FullName: "name",
  Purpose: "channel",
  Channel: "channel",
  RefreshToken: "none",
};

const KIND_MESSAGES: Record<AppErrorKind, string> = {
  offline: "مفيش اتصال بالإنترنت، جرب تاني",
  timeout: "السيرفر بياخد وقت طويل، جرب تاني",
  validation: "بيانات الطلب غير صحيحة",
  unauthorized: "انتهت الجلسة، سجّل الدخول تاني",
  notFound: "الكود غير صحيح، جرب تاني",
  conflict: "الكود ده اتستخدم خلاص، اطلب كود جديد",
  rateLimited: "عدد محاولات زايد، استنى شوية وجرب تاني",
  server: "حصل مشكلة في السيرفر، جرب تاني",
  envelope: "رد السيرفر مش مفهوم، جرب تاني",
};

// A domain code is a Something.Else key; a validation key is a bare word
function isErrorCode(key: string): boolean {
  return /^[A-Za-z]+\.[A-Za-z]+$/.test(key);
}

// The i18n key (an Arabic sentence) for any failure
export function apiErrorMessageKey(error: unknown): string {
  if (!(error instanceof AppError)) return KIND_MESSAGES.server;

  const field = Object.keys(error.fieldErrors)[0];
  const fieldMessage = field ? AUTH_FIELD_MESSAGES[field] : undefined;
  if (error.code === "Validation.Failed" && fieldMessage) return fieldMessage;

  if (error.code && AUTH_ERROR_MESSAGES[error.code]) return AUTH_ERROR_MESSAGES[error.code];
  if (fieldMessage) return fieldMessage;

  if (field) {
    // A key the catalog does not know is still a rejected request body.
    if (error.code === "Validation.Failed" || !isErrorCode(field)) return KIND_MESSAGES.validation;
  }

  if (error.status === 400 || error.status === 404) {
    // Tenant-resolution failures are the documented ProblemDetails cases.
    const tenant = tenantProblemCode(error);
    if (tenant) return AUTH_ERROR_MESSAGES[tenant];
  }
  return KIND_MESSAGES[error.kind];
}

// Which input a failure belongs to, so the screen can put the message under the right
export function apiErrorFieldTarget(error: unknown): AuthFieldTarget | null {
  if (!(error instanceof AppError)) return null;
  const key = Object.keys(error.fieldErrors)[0];
  if (!key) return null;
  return AUTH_FIELD_TARGETS[key] ?? null;
}

// ProblemDetails.title is the only signal a tenant problem sends
function tenantProblemCode(error: AppError): AuthErrorCode | null {
  const detail = (error.problemDetail ?? "").toLowerCase();
  const kind = error.kind;
  if (kind === "unauthorized") return "Tenant.Unresolved";
  if (kind === "notFound") return "Tenant.NotFound";
  if (detail.includes("tenant") || detail.includes("subdomain")) {
    return kind === "validation" && error.status === 400 ? "Tenant.Conflicting" : "Tenant.NotFound";
  }
  return null;
}

// Whether a failed refresh ends the session
export function isFatalRefreshError(error: unknown): boolean {
  if (!(error instanceof AppError)) return false;
  if (error.status === 401) return true;
  return error.status === 409 && (error.code ?? "").startsWith("RefreshToken.");
}

// The one failure the guide says to retry
export function isTenantResolutionError(error: unknown): boolean {
  if (!(error instanceof AppError)) return false;
  return error.code === "Tenant.NotFound" || error.code === "Tenant.Unresolved";
}

// Request plumbing

// The longest any single tenant or BFF call is allowed to take
export const REQUEST_TIMEOUT_MS = 12000;

// The contract's own code lifetime, and the value used when a response carries no
export const OTP_LIFETIME_SECONDS = 300;

// The longest token this app will hold anywhere
export const MAX_TOKEN_LENGTH = 8192;

// How long a refresh token, and the httpOnly cookie that carries it
export const REFRESH_TOKEN_LIFETIME_DAYS = 14;

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  // Sent as If-None-Match so a cached branding payload costs a 304
  etag?: string | null;
  timeoutMs?: number;
  // Tenant API calls never send cookies, the bearer token is the credential
  credentials?: RequestCredentials;
  // local targets this app's own /api/auth/* routes instead of the tenant host
  target?: "tenant" | "local";
  // Per-request tenant host resolved from the request, when the caller has one
  baseUrl?: string;
  // Customer access token, sent as Authorization: Bearer
  token?: string | null;
  // A non-idempotent call must not be replayed by the cold-start retry
  retry?: boolean;
};

type RawResponse = {
  status: number;
  // undefined when the server answered 304 with an empty body
  body: unknown;
  // Parsed body when the response was application/problem+json, else null
  problem: ProblemDetails | null;
  etag: string | null;
  retryAfterSeconds: number | null;
  // The body was not JSON at all, an HTML developer exception page, say
  nonJson: boolean;
};

// One call, with the guide's cold-start retry folded into the same budget
async function rawRequest(path: string, options: RequestOptions = {}): Promise<RawResponse> {
  const budgetMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const deadline = Date.now() + budgetMs;
  try {
    return await requestOnce(path, options, budgetMs);
  } catch (error) {
    const left = deadline - Date.now();
    if (options.retry !== false && options.target !== "local" && left > 0 && isTenantResolutionError(error)) {
      return requestOnce(path, options, left);
    }
    throw error;
  }
}

async function requestOnce(path: string, options: RequestOptions, timeoutMs: number): Promise<RawResponse> {
  const url = options.target === "local" ? path : joinApiUrl(options.baseUrl ?? apiBaseUrl(), path);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.etag) headers["If-None-Match"] = options.etag;
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  // No X-Tenant-Id, ever: for anonymous login requests the tenant comes from // the

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      credentials: options.credentials ?? "omit",
    });
  } catch (cause) {
    clearTimeout(timeout);
    throw new AppError({
      kind: cause instanceof Error && cause.name === "AbortError" ? "timeout" : "offline",
      status: 0,
    });
  }
  clearTimeout(timeout);

  const etag = response.headers.get("ETag");
  const retryAfterSeconds = parseRetryAfter(response.headers.get("Retry-After"));
  if (response.status === 304) {
    return { status: 304, body: undefined, problem: null, etag, retryAfterSeconds, nonJson: false };
  }

  const contentType = response.headers.get("Content-Type") ?? "";
  let parsed: unknown = null;
  let nonJson = false;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
    nonJson = true;
  }

  const problem = isProblem(parsed, contentType) ? (parsed as ProblemDetails) : null;

  if (!response.ok) {
    throw errorFromResponse(response.status, parsed, problem, nonJson, retryAfterSeconds, contentType);
  }

  return { status: response.status, body: parsed, problem: null, etag, retryAfterSeconds, nonJson };
}

// application/problem+json is how the tenant middleware reports a host it cannot map
function isProblem(parsed: unknown, contentType: string): boolean {
  if (!parsed || typeof parsed !== "object") return false;
  if (contentType.includes("application/problem+json")) return true;
  const value = parsed as Record<string, unknown>;
  return value.isSuccess === undefined && ("title" in value || "type" in value) && "status" in value;
}

// The documented ProblemDetails.title values, in the API's own words
function problemCode(problem: ProblemDetails, status: number): AuthErrorCode | null {
  const title = (problem.title ?? "").toLowerCase();
  if (title.includes("unresolved")) return "Tenant.Unresolved";
  if (title.includes("not found")) return "Tenant.NotFound";
  if (title.includes("tenant") && status === 400) return "Tenant.Conflicting";
  if (status === 401) return "Tenant.Unresolved";
  if (status === 404) return "Tenant.NotFound";
  if (title.includes("tenant")) return "Tenant.Conflicting";
  return null;
}

const kindByStatus: Record<number, AppErrorKind> = {
  401: "unauthorized",
  404: "notFound",
  409: "conflict",
  422: "validation",
  429: "rateLimited",
};

function kindFor(status: number): AppErrorKind {
  return kindByStatus[status] ?? (status >= 500 ? "server" : "validation");
}

// Splits an errors dictionary into the domain code and the field failures
function splitErrors(errors: Record<string, string> | null | undefined): {
  code: AuthErrorCode | null;
  fieldErrors: Record<string, string>;
} {
  if (!errors || typeof errors !== "object") return { code: null, fieldErrors: {} };
  const fieldErrors: Record<string, string> = {};
  let code: AuthErrorCode | null = null;
  for (const [key, message] of Object.entries(errors)) {
    if (typeof key !== "string" || typeof message !== "string") continue;
    if (isErrorCode(key)) {
      // Domain first wins; a response can legitimately carry several
      if (!code) code = key as AuthErrorCode;
    } else {
      fieldErrors[key] = message;
    }
  }
  return { code, fieldErrors };
}

// Turns any failed response, enveloped or not, into one AppError
function errorFromResponse(
  status: number,
  parsed: unknown,
  problem: ProblemDetails | null,
  nonJson: boolean,
  retryAfterSeconds: number | null,
  contentType: string,
): AppError {
  const kind = kindFor(status);

  if (problem) {
    return new AppError({
      kind,
      status,
      code: problemCode(problem, status),
      retryAfterSeconds,
      problemDetail: problem.detail ?? problem.title ?? null,
    });
  }

  // A bare 500 (no envelope, no ProblemDetails
  if (nonJson || parsed === null || typeof parsed !== "object") {
    return new AppError({ kind, status, retryAfterSeconds });
  }

  const envelope = parsed as ApiResponse<unknown>;
  const { code, fieldErrors } = splitErrors(envelope.errors);
  return new AppError({
    kind,
    status,
    // Validation.Failed is the documented umbrella for field-level failures
    code: code ?? (Object.keys(fieldErrors).length ? "Validation.Failed" : null),
    fieldErrors,
    retryAfterSeconds,
    problemDetail: contentType.includes("application/json") ? null : contentType,
  });
}

// Reads an envelope's errors for a response that arrived with 2xx
function errorFromEnvelope(envelope: ApiResponse<unknown>, status: number, retryAfterSeconds: number | null) {
  const code = typeof envelope.statusCode === "number" ? envelope.statusCode : status;
  const { code: domain, fieldErrors } = splitErrors(envelope.errors);
  return new AppError({
    kind: kindFor(code),
    status: code,
    code: domain ?? (Object.keys(fieldErrors).length ? "Validation.Failed" : null),
    fieldErrors,
    retryAfterSeconds,
  });
}

function envelopeOf(body: unknown, status: number, retryAfterSeconds: number | null): ApiResponse<unknown> {
  if (!body || typeof body !== "object") {
    throw new AppError({ kind: "envelope", status, retryAfterSeconds });
  }
  return body as ApiResponse<unknown>;
}

// Payload endpoints: a success with no data is a broken answer, not a void
function unwrap<T>(body: unknown, status: number, retryAfterSeconds: number | null): T {
  const envelope = envelopeOf(body, status, retryAfterSeconds);
  if (envelope.isSuccess === false || envelope.data === null || envelope.data === undefined) {
    throw errorFromEnvelope(envelope, status, retryAfterSeconds);
  }
  return envelope.data as T;
}

// /revoke succeeds with "data": null, and a BFF may answer 204 with no body at all
function unwrapVoid(body: unknown, status: number, retryAfterSeconds: number | null): void {
  if (status === 204) return;
  const envelope = envelopeOf(body, status, retryAfterSeconds);
  if (envelope.isSuccess === false) throw errorFromEnvelope(envelope, status, retryAfterSeconds);
}

// A customer endpoint that needs the bearer token, unwrapped like every other payload
export async function authorizedRequest<T>(
  path: string,
  options: {
    token: string;
    method?: "GET" | "POST";
    body?: unknown;
    retry?: boolean;
    timeoutMs?: number;
    // local keeps the token on this origin, behind the app's own BFF
    target?: "tenant" | "local";
  },
): Promise<T> {
  const response = await rawRequest(path, {
    method: options.method,
    body: options.body,
    token: options.token,
    retry: options.retry,
    timeoutMs: options.timeoutMs,
    target: options.target,
  });
  return unwrap<T>(response.body, response.status, response.retryAfterSeconds);
}

// Token expiry

// The contract's two expiry fields, reduced to one truth, or a refusal
function tokenExpiry(
  data: { expiresIn?: unknown; expiresAtUtc?: unknown },
  status: number,
): { expiresIn: number; expiresAtUtc: string } {
  const raw = typeof data.expiresIn === "string" ? Number(data.expiresIn) : data.expiresIn;
  const expiresIn = typeof raw === "number" && Number.isFinite(raw) ? Math.floor(raw) : 0;
  const expiresAtUtc = typeof data.expiresAtUtc === "string" ? data.expiresAtUtc.trim() : "";
  if (expiresIn <= 0 && !Number.isFinite(Date.parse(expiresAtUtc))) {
    throw new AppError({ kind: "envelope", status });
  }
  return { expiresIn, expiresAtUtc };
}

// Phone normalisation

// The backend takes a single phone string
export function normalizeEgyptianPhone(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith("20")) return `+${digits}`;
  if (digits.startsWith("0")) return `+20${digits.slice(1)}`;
  return `+20${digits}`;
}

// Whether a normalised number is worth sending at all
export function isUsablePhone(normalized: string): boolean {
  const digits = normalized.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

// Transport dispatch

// The simulator is imported only when a dev/test build asked for it
async function mockTransport() {
  const { authMock } = await import("@/lib/auth-mock");
  return authMock;
}

// One-time adoption of a refresh token an older build left in localStorage
export async function attachStoredRefresh(refreshToken: string): Promise<void> {
  // Nothing to adopt in the simulator: it keeps its own in-memory jar and never // reads
  if (authTransport() === "mock") return;

  await rawRequest("/api/auth/session", {
    method: "POST",
    target: "local",
    credentials: "same-origin",
    body: { refreshToken },
  });
}

// Endpoints the storefront may call

export type BrandingResult =
  | { notModified: true; branding: null; etag: string | null }
  | { notModified: false; branding: RestaurantBranding; etag: string | null };

export async function fetchBranding(
  options: { etag?: string | null; baseUrl?: string } = {},
): Promise<BrandingResult> {
  const response = await rawRequest("/api/v1/Branding", {
    etag: options.etag ?? null,
    baseUrl: options.baseUrl,
  });
  if (response.status === 304) return { notModified: true, branding: null, etag: response.etag };
  return {
    notModified: false,
    branding: unwrap<RestaurantBranding>(response.body, response.status, response.retryAfterSeconds),
    etag: response.etag,
  };
}

// The storefront's delivery fee quote
export type DeliveryFeeQuote = {
  isDeliverable: boolean;
  deliveryFee: number;
  distanceKm: number;
  branchId: string | null;
};

type DeliveryFeeResponse = {
  isDeliverable?: boolean;
  nearestBranchId?: string | null;
  distanceKm?: number;
  deliveryFee?: number;
};

export async function fetchDeliveryFeeQuote(options: {
  lat: number;
  lng: number;
}): Promise<DeliveryFeeQuote> {
  const params = new URLSearchParams({
    lat: String(options.lat),
    lng: String(options.lng),
  });
  const response = await rawRequest(`/api/v1/delivery/fees?${params.toString()}`);
  const data = unwrap<DeliveryFeeResponse>(
    response.body,
    response.status,
    response.retryAfterSeconds,
  );
  return {
    isDeliverable: data.isDeliverable === true,
    deliveryFee:
      typeof data.deliveryFee === "number" && Number.isFinite(data.deliveryFee)
        ? data.deliveryFee
        : 0,
    distanceKm:
      typeof data.distanceKm === "number" && Number.isFinite(data.distanceKm)
        ? data.distanceKm
        : 0,
    branchId: data.nearestBranchId ?? null,
  };
}

export type StorefrontPaymentMethod = {
  paymentMethod: string;
  nameAr?: string | null;
  nameEn?: string | null;
  accountIdentifier?: string | null;
  requiresVerificationProof?: boolean;
  instructionsAr?: string | null;
  instructionsEn?: string | null;
};

// Payment methods the tenant accepts (GET /api/v1/payment-methods).
export async function fetchPaymentMethods(): Promise<StorefrontPaymentMethod[]> {
  const response = await rawRequest("/api/v1/payment-methods");
  const data = unwrap<StorefrontPaymentMethod[]>(
    response.body,
    response.status,
    response.retryAfterSeconds,
  );
  return Array.isArray(data)
    ? data.filter(
        (item): item is StorefrontPaymentMethod =>
          typeof item?.paymentMethod === "string",
      )
    : [];
}

// Payment codes the tenant accepts (GET /api/v1/payment-methods).
export async function fetchPaymentMethodCodes(): Promise<string[]> {
  const methods = await fetchPaymentMethods();
  return methods.map((item) => item.paymentMethod);
}

// Step 1
export async function requestOtp(options: {
  phoneNumber: string;
  channel?: OtpChannel;
  purpose?: OtpPurpose;
}): Promise<RequestOtpData> {
  if (authTransport() === "mock") {
    const mock = await mockTransport();
    return mock.requestOtp(options);
  }

  const response = await rawRequest("/api/auth/otp/request", {
    method: "POST",
    target: "local",
    credentials: "same-origin",
    body: {
      phoneNumber: options.phoneNumber,
      // The guide's casing, which the API's own 422 names ("Sms or WhatsApp")
      channel: options.channel === "whatsapp" ? "WhatsApp" : "Sms",
    },
  });
  const data = unwrap<Partial<RequestOtpData>>(response.body, response.status, response.retryAfterSeconds);
  if (typeof data.challengeId !== "string" || !data.challengeId) {
    throw new AppError({ kind: "envelope", status: response.status, retryAfterSeconds: response.retryAfterSeconds });
  }
  return {
    challengeId: data.challengeId,
    expiresAtUtc: typeof data.expiresAtUtc === "string" ? data.expiresAtUtc : "",
    // A negative or fractional lifetime would break every countdown built on it
    expiresInSeconds: Number.isFinite(data.expiresInSeconds)
      ? Math.max(0, Math.floor(Number(data.expiresInSeconds)))
      : 0,
    devOtpCode: typeof data.devOtpCode === "string" ? data.devOtpCode : null,
  };
}

// The name fields the deployed build actually sends
type DeployedCustomerName = { firstName?: unknown; lastName?: unknown };

// The guide's fullName, or the deployed pair joined into the same thing
function customerName(data: Partial<CustomerLoginData> & DeployedCustomerName): string {
  if (typeof data.fullName === "string" && data.fullName.trim()) return data.fullName.trim().slice(0, 200);
  return [data.firstName, data.lastName]
    .filter((part): part is string => typeof part === "string" && part.trim() !== "")
    .map((part) => part.trim())
    .join(" ")
    .slice(0, 200);
}

// Public account deletion. Called from the browser and never through a local route: the API
// limits requests per visitor IP, and through this server every visitor would share one.
export type AccountDeletionChallenge = {
  challengeId: string;
  expiresInSeconds: number;
  devOtpCode: string | null;
};

const ACCOUNT_DELETION_PATH = "/api/v1/account/deletion-requests";

const ACCOUNT_DELETION_ERRORS: Record<string, string> = {
  "AccountDeletion.InvalidCode": "الكود غير صحيح أو انتهت صلاحيته، أو مفيش حساب بالرقم ده في المطعم ده",
  "Customer.HasActiveOrders": "عندك طلب لسه شغال، جرب تحذف الحساب بعد ما يخلص",
};

export function accountDeletionErrorKey(error: unknown): string {
  const code = error instanceof AppError ? (error.code as string | null) : null;
  return (code && ACCOUNT_DELETION_ERRORS[code]) || apiErrorMessageKey(error);
}

export async function requestAccountDeletion(phoneNumber: string): Promise<AccountDeletionChallenge> {
  const response = await rawRequest(ACCOUNT_DELETION_PATH, {
    method: "POST",
    body: { phoneNumber },
    retry: false,
  });
  const data = unwrap<Partial<AccountDeletionChallenge>>(response.body, response.status, response.retryAfterSeconds);
  if (typeof data.challengeId !== "string" || !data.challengeId) {
    throw new AppError({ kind: "envelope", status: response.status });
  }
  return {
    challengeId: data.challengeId,
    expiresInSeconds: Number.isFinite(data.expiresInSeconds)
      ? Math.max(0, Math.floor(Number(data.expiresInSeconds)))
      : 0,
    devOtpCode: typeof data.devOtpCode === "string" && /^\d{6}$/.test(data.devOtpCode) ? data.devOtpCode : null,
  };
}

export async function confirmAccountDeletion(options: {
  challengeId: string;
  code: string;
  confirmation: string;
  /** Not stored by the API yet, which ignores fields it does not know. */
  reason?: string;
  reasonDetails?: string;
}): Promise<void> {
  const response = await rawRequest(`${ACCOUNT_DELETION_PATH}/confirm`, {
    method: "POST",
    body: {
      challengeId: options.challengeId,
      code: options.code,
      confirmation: options.confirmation,
      reason: options.reason || undefined,
      reasonDetails: options.reasonDetails?.trim() || undefined,
    },
    retry: false,
  });
  unwrapVoid(response.body, response.status, response.retryAfterSeconds);
}

// Step 2
export async function verifyOtp(options: {
  challengeId: string;
  code: string;
  fullName?: string;
}): Promise<CustomerSessionPayload> {
  if (authTransport() === "mock") {
    const mock = await mockTransport();
    return mock.verifyOtp(options);
  }

  const response = await rawRequest("/api/auth/otp/verify", {
    method: "POST",
    target: "local",
    credentials: "same-origin",
    body: {
      challengeId: options.challengeId,
      code: options.code.trim(),
      // The live contract is closed to extra fields and names the account // through
    },
  });
  const data = unwrap<Partial<CustomerLoginData> & DeployedCustomerName>(
    response.body,
    response.status,
    response.retryAfterSeconds,
  );
  if (typeof data.accessToken !== "string" || !data.accessToken) {
    throw new AppError({ kind: "envelope", status: response.status, retryAfterSeconds: response.retryAfterSeconds });
  }
  return {
    customerId: typeof data.customerId === "string" ? data.customerId : "",
    phoneNumber: typeof data.phoneNumber === "string" ? data.phoneNumber : "",
    fullName: customerName(data),
    email: typeof data.email === "string" ? data.email : null,
    accessToken: data.accessToken,
    tokenType: typeof data.tokenType === "string" ? data.tokenType : "Bearer",
    ...tokenExpiry(data, response.status),
    // Status fields are copied only when the API actually sent them
    ...(typeof data.isNewCustomer === "boolean" ? { isNewCustomer: data.isNewCustomer } : {}),
    ...(typeof data.isPhoneVerified === "boolean" ? { isPhoneVerified: data.isPhoneVerified } : {}),
    ...(typeof data.isEmailVerified === "boolean" ? { isEmailVerified: data.isEmailVerified } : {}),
    ...(typeof data.profileCompleted === "boolean" ? { profileCompleted: data.profileCompleted } : {}),
    ...(data.nextStep === "CompleteProfile" || data.nextStep === "Home"
      ? { nextStep: data.nextStep }
      : {}),
  };
}

// Rotation is the reason only the BFF may call this
export async function refreshSession(): Promise<TokenPair> {
  if (authTransport() === "mock") {
    const mock = await mockTransport();
    return mock.refreshSession();
  }

  const response = await rawRequest("/api/auth/refresh", {
    method: "POST",
    target: "local",
    credentials: "same-origin",
    body: {},
  });
  const data = unwrap<Partial<RefreshData>>(response.body, response.status, response.retryAfterSeconds);
  if (typeof data.accessToken !== "string" || !data.accessToken) {
    throw new AppError({ kind: "envelope", status: response.status, retryAfterSeconds: response.retryAfterSeconds });
  }
  return {
    accessToken: data.accessToken,
    tokenType: typeof data.tokenType === "string" ? data.tokenType : "Bearer",
    ...tokenExpiry(data, response.status),
    refreshTokenExpiresAtUtc:
      typeof data.refreshTokenExpiresAtUtc === "string" ? data.refreshTokenExpiresAtUtc : null,
  };
}

// Splits the single "full name" the sign-in screen collects into the two parts
export function splitFullName(value: string): { firstName: string; lastName: string } {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  return {
    firstName: parts[0].slice(0, 100),
    lastName: parts.slice(1).join(" ").slice(0, 100),
  };
}

// Completes the profile the OTP login just proved the phone for
export async function completeProfile(options: {
  accessToken: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  // Optional friend's referral code (loyalty); dropped unless it is a plain code
  referralCode?: string | null;
}): Promise<CompleteProfileData> {
  if (authTransport() === "mock") {
    const mock = await mockTransport();
    return mock.completeProfile(options);
  }

  const email = (options.email ?? "").trim().slice(0, 200);
  const referralCode = normalizeReferralCode(options.referralCode);
  const response = await rawRequest("/api/auth/profile", {
    method: "POST",
    target: "local",
    credentials: "same-origin",
    body: {
      accessToken: options.accessToken,
      firstName: options.firstName.trim().slice(0, 100),
      lastName: options.lastName.trim().slice(0, 100),
      ...(email ? { email } : {}),
      ...(referralCode ? { referralCode } : {}),
    },
  });
  const data = unwrap<{
    profile?: Partial<CustomerProfileData>;
    session?: Partial<RefreshData>;
  }>(response.body, response.status, response.retryAfterSeconds);
  const session = data.session;
  if (!session || typeof session.accessToken !== "string" || !session.accessToken) {
    throw new AppError({ kind: "envelope", status: response.status, retryAfterSeconds: response.retryAfterSeconds });
  }

  const profile = data.profile ?? {};
  return {
    profile: {
      customerId: typeof profile.customerId === "string" ? profile.customerId : "",
      phoneNumber: typeof profile.phoneNumber === "string" ? profile.phoneNumber : null,
      firstName: typeof profile.firstName === "string" ? profile.firstName : null,
      lastName: typeof profile.lastName === "string" ? profile.lastName : null,
      fullName: typeof profile.fullName === "string" ? profile.fullName : null,
      email: typeof profile.email === "string" ? profile.email : null,
      isPhoneVerified: profile.isPhoneVerified === true,
      isEmailVerified: profile.isEmailVerified === true,
      profileCompleted: profile.profileCompleted === true,
      nextStep: profile.nextStep === "Home" ? "Home" : "CompleteProfile",
    },
    session: {
      accessToken: session.accessToken,
      tokenType: typeof session.tokenType === "string" ? session.tokenType : "Bearer",
      ...tokenExpiry(session, response.status),
      refreshTokenExpiresAtUtc:
        typeof session.refreshTokenExpiresAtUtc === "string" ? session.refreshTokenExpiresAtUtc : null,
    },
  };
}

// Logout
export async function revokeSession(): Promise<void> {
  // Inside the try, not before it: the simulator answers 409 AlreadyRevoked // the same
  try {
    if (authTransport() === "mock") {
      const mock = await mockTransport();
      await mock.revokeSession();
      return;
    }

    const response = await rawRequest("/api/auth/revoke", {
      method: "POST",
      target: "local",
      credentials: "same-origin",
      body: { reason: "User logged out" },
    });
    unwrapVoid(response.body, response.status, response.retryAfterSeconds);
  } catch (error) {
    if (error instanceof AppError && error.code === "RefreshToken.AlreadyRevoked") return;
    throw error;
  }
}

// The low-level forwarder the BFF routes use
export type TenantAnswer = {
  status: number;
  contentType: string;
  body: unknown;
  retryAfterSeconds: number | null;
};

export async function forwardToTenant(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown; token?: string | null; baseUrl?: string },
): Promise<TenantAnswer> {
  const deadline = Date.now() + REQUEST_TIMEOUT_MS;
  const first = await forwardOnce(path, init, REQUEST_TIMEOUT_MS);
  if (!isColdStartAnswer(first)) return first;
  // Same shared budget as the browser client
  const left = Math.floor(deadline - Date.now());
  if (left <= 0) return first;
  return forwardOnce(path, init, left);
}

async function forwardOnce(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown; token?: string | null; baseUrl?: string },
  timeoutMs: number,
): Promise<TenantAnswer> {
  const response = await fetch(joinApiUrl(init.baseUrl ?? apiBaseUrl(), path), {
    method: init.method ?? "POST",
    headers: {
      Accept: "application/json",
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(Math.max(1, timeoutMs)),
  });

  const contentType = response.headers.get("Content-Type") ?? "application/json";
  const retryAfterSeconds = parseRetryAfter(response.headers.get("Retry-After"));
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, contentType, body, retryAfterSeconds };
}

// Whether a relayed answer is the tenant cache being cold
function isColdStartAnswer(answer: TenantAnswer): boolean {
  if (answer.status >= 200 && answer.status < 300) return false;
  const problem = isProblem(answer.body, answer.contentType) ? (answer.body as ProblemDetails) : null;
  const error = errorFromResponse(
    answer.status,
    answer.body,
    problem,
    answer.body === null,
    answer.retryAfterSeconds,
    answer.contentType,
  );
  return isTenantResolutionError(error);
}
