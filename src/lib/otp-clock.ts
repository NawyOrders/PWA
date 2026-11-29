// The two countdowns the OTP step runs

/** How long the resend link stays out of reach after a code is issued. */
export const RESEND_COOLDOWN_SECONDS = 45;

// A countdown nobody can watch is not a countdown
export const MAX_COUNTDOWN_SECONDS = 3600;

export type ChallengeTiming = {
  expiresAtUtc?: string | null;
  expiresInSeconds?: number | null;
};

// Whole seconds a freshly issued challenge stays verifiable
export function codeSecondsLeft(timing: ChallengeTiming, now: number = Date.now()): number {
  const raw = (timing.expiresAtUtc ?? "").trim();
  if (raw) {
    const at = Date.parse(raw);
    // A malformed timestamp must not be read as "expired"
    if (Number.isFinite(at)) return clampSeconds(Math.ceil((at - now) / 1000));
  }
  const seconds = Number(timing.expiresInSeconds);
  if (!Number.isFinite(seconds)) return 0;
  return clampSeconds(Math.floor(seconds));
}

/** A number a countdown can be built from: never negative, never absurd. */
function clampSeconds(seconds: number): number {
  if (seconds <= 0) return 0;
  return Math.min(Math.floor(seconds), MAX_COUNTDOWN_SECONDS);
}

// How long before the resend link is offered again
export function resendCooldownSeconds(codeSeconds: number, cap = RESEND_COOLDOWN_SECONDS): number {
  if (!Number.isFinite(codeSeconds) || codeSeconds <= 0) return cap;
  return Math.min(cap, codeSeconds);
}

// mm:ss, the shape the screen prints inside a dir="ltr" span
export function formatCountdown(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}
