// Referral code handling for the onboarding step (POST /account/profile)

const REFERRAL_PATTERN = /^[A-Za-z0-9]{4,20}$/;
export const REFERRAL_STORAGE_KEY = "nawy-ref-v1";

// A referral code from ?ref= or an input; anything that is not a plain code is dropped
export function normalizeReferralCode(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return REFERRAL_PATTERN.test(trimmed) ? trimmed.toUpperCase() : null;
}

// Remembers a valid ?ref= for the rest of the session
export function captureReferralFromUrl(search: string, storage?: Pick<Storage, "setItem"> | null): string | null {
  let code: string | null = null;
  try {
    code = normalizeReferralCode(new URLSearchParams(search).get("ref"));
  } catch {
    return null;
  }
  if (!code) return null;
  try {
    (storage ?? globalThis.sessionStorage)?.setItem(REFERRAL_STORAGE_KEY, code);
  } catch {
    /* storage can be blocked; the link still works for this page view */
  }
  return code;
}

// The code captured earlier in this session, re-validated on the way out
export function pendingReferralCode(storage?: Pick<Storage, "getItem"> | null): string | null {
  try {
    return normalizeReferralCode((storage ?? globalThis.sessionStorage)?.getItem(REFERRAL_STORAGE_KEY));
  } catch {
    return null;
  }
}

// Forget the code once the profile request carried it
export function clearPendingReferral(storage?: Pick<Storage, "removeItem"> | null): void {
  try {
    (storage ?? globalThis.sessionStorage)?.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
}
