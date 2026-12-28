import { describe, expect, it } from "vitest";
import { clampPhoneInput, isCompletePhone, phoneDigitLimit } from "@/lib/phone-input";

describe("the phone field's length rules", () => {
  it("allows eleven digits from a leading zero and ten from a leading one", () => {
    expect(phoneDigitLimit("01012345678")).toBe(11);
    expect(phoneDigitLimit("1012345678")).toBe(10);
  });

  it("refuses the digit after the last one the number can hold", () => {
    expect(clampPhoneInput("010123456789")).toBe("01012345678");
    expect(clampPhoneInput("10123456789")).toBe("1012345678");
  });

  it("keeps a number that is still being typed exactly as typed", () => {
    expect(clampPhoneInput("0101234")).toBe("0101234");
    expect(clampPhoneInput("1012")).toBe("1012");
  });

  it("drops anything that is not a digit, and folds a pasted country code", () => {
    expect(clampPhoneInput("0101 234 5678")).toBe("01012345678");
    expect(clampPhoneInput("+201012345678")).toBe("1012345678");
    expect(clampPhoneInput("00201012345678")).toBe("1012345678");
  });

  it("calls a number complete only at the length its first digit allows", () => {
    expect(isCompletePhone("01012345678")).toBe(true);
    expect(isCompletePhone("0101234567")).toBe(false);
    expect(isCompletePhone("1012345678")).toBe(true);
    expect(isCompletePhone("101234567")).toBe(false);
  });

  it("never calls a number complete when it does not start like a mobile", () => {
    expect(isCompletePhone("")).toBe(false);
    expect(isCompletePhone("123")).toBe(false);
    expect(isCompletePhone("201012345678")).toBe(false);
  });
});
