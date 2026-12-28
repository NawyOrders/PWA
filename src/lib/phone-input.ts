// The login form's own rules for the number a customer types.
//
// An Egyptian mobile number is written either with its trunk zero (01012345678,
// 11 digits) or without it (1012345678, 10 digits). The field accepts one of
// those two shapes and nothing longer, so a customer cannot type past the number
// the first digit promises, and the send button waits for that last digit.

const TRUNK_ZERO = "0";
const NATIONAL_LENGTH = 11;
const WITHOUT_ZERO_LENGTH = 10;
const FALLBACK_LENGTH = NATIONAL_LENGTH;

/** The most digits this number may hold: 11 from a leading 0, 10 from a leading 1. */
export function phoneDigitLimit(value: string): number {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith(TRUNK_ZERO)) return NATIONAL_LENGTH;
  if (digits.startsWith("1")) return WITHOUT_ZERO_LENGTH;
  // Nothing else is a mobile start; the form still holds a sane ceiling for it
  return FALLBACK_LENGTH;
}

/**
 * What the field keeps as the customer types or pastes: digits only, an
 * international Egyptian prefix folded back to the national form, and no more
 * than the number can hold.
 */
export function clampPhoneInput(value: string): string {
  let digits = value.replace(/\D/g, "");
  // A pasted +20 / 0020 number is the same number, written nationally
  if (digits.startsWith("0020")) digits = digits.slice(4);
  else if (digits.startsWith("20") && digits.length > WITHOUT_ZERO_LENGTH) digits = digits.slice(2);
  return digits.slice(0, phoneDigitLimit(digits));
}

/** True when the number has reached the length its first digit allows. */
export function isCompletePhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith(TRUNK_ZERO)) return digits.length === NATIONAL_LENGTH;
  if (digits.startsWith("1")) return digits.length === WITHOUT_ZERO_LENGTH;
  return false;
}
