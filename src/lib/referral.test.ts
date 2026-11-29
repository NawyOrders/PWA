import { describe, expect, it, vi } from "vitest";
import {
  REFERRAL_STORAGE_KEY,
  captureReferralFromUrl,
  clearPendingReferral,
  normalizeReferralCode,
  pendingReferralCode,
} from "@/lib/referral";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => { data[k] = v; },
    removeItem: (k: string) => { delete data[k]; },
  };
}

describe("normalizeReferralCode", () => {
  it("trims surrounding whitespace, including a trailing newline", () => {
    expect(normalizeReferralCode("NAWY8F2K\n")).toBe("NAWY8F2K");
  });
  it("upper-cases and accepts plain codes", () => {
    expect(normalizeReferralCode(" nawy8f2k ")).toBe("NAWY8F2K");
  });
  it.each([
    "", null, undefined, "abc", "a".repeat(21), "NAWY 8F2K", "NAWY-8F2K",
    "<script>alert(1)</script>", "../../etc/passwd", "كود١٢٣٤", "NAWY8F2K&admin=true",
  ])("drops %j", (value) => {
    expect(normalizeReferralCode(value as string | null | undefined)).toBeNull();
  });
});

describe("captureReferralFromUrl", () => {
  it("stores a valid ?ref and returns it", () => {
    const storage = memoryStorage();
    expect(captureReferralFromUrl("?utm=x&ref=nawy8f2k", storage)).toBe("NAWY8F2K");
    expect(storage.data[REFERRAL_STORAGE_KEY]).toBe("NAWY8F2K");
  });
  it("never stores an invalid code and keeps an earlier valid one", () => {
    const storage = memoryStorage({ [REFERRAL_STORAGE_KEY]: "GOODCODE1" });
    expect(captureReferralFromUrl("?ref=%3Cimg%20src%3Dx%3E", storage)).toBeNull();
    expect(captureReferralFromUrl("", storage)).toBeNull();
    expect(storage.data[REFERRAL_STORAGE_KEY]).toBe("GOODCODE1");
  });
  it("survives blocked storage", () => {
    const storage = { setItem: vi.fn(() => { throw new Error("blocked"); }) };
    expect(captureReferralFromUrl("?ref=ABCD1234", storage)).toBe("ABCD1234");
  });
});

describe("pendingReferralCode / clearPendingReferral", () => {
  it("re-validates what storage returns, so a tampered value is not sent", () => {
    expect(pendingReferralCode(memoryStorage({ [REFERRAL_STORAGE_KEY]: "<b>x</b>" }))).toBeNull();
    expect(pendingReferralCode(memoryStorage({ [REFERRAL_STORAGE_KEY]: "ABCD1234" }))).toBe("ABCD1234");
  });
  it("is null when storage throws", () => {
    expect(pendingReferralCode({ getItem: () => { throw new Error("x"); } })).toBeNull();
  });
  it("clears the code so later profile edits do not resend it", () => {
    const storage = memoryStorage({ [REFERRAL_STORAGE_KEY]: "ABCD1234" });
    clearPendingReferral(storage);
    expect(pendingReferralCode(storage)).toBeNull();
  });
});
