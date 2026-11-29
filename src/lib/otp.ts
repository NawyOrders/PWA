// Verification codes for the offline demo

// Six digits, the same shape as the tenant API's devOtpCode
export const OTP_LENGTH = 6;

/** Wrong guesses a demo code survives before it has to be re-requested. */
export const DEMO_MAX_ATTEMPTS = 5;

// 4294967280 is the largest multiple of ten below 2^32
export function generateOtpCode(length: number = OTP_LENGTH): string {
  const source = globalThis.crypto;
  if (!source || typeof source.getRandomValues !== "function") return "";

  const digits: string[] = [];
  const buffer = new Uint32Array(Math.max(length, 8));
  const limit = 4294967280;
  // Bounded so a pathological RNG cannot hang the screen; a real one needs one // draw
  let draws = 0;
  while (digits.length < length && draws < 50) {
    draws += 1;
    source.getRandomValues(buffer);
    for (const value of buffer) {
      if (value >= limit) continue;
      digits.push(String(value % 10));
      if (digits.length === length) break;
    }
  }

  return digits.length === length ? digits.join("") : "";
}
