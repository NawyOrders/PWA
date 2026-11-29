import { describe, expect, it } from "vitest";
import { sanitizeBranding } from "@/lib/branding";
import { isProtectedPath } from "@/lib/routes";

describe("loyalty gate in branding", () => {
  it("keeps isLoyaltyEnabled only when it is exactly true", () => {
    expect(sanitizeBranding({ nameAr: "x", isLoyaltyEnabled: true })?.isLoyaltyEnabled).toBe(true);
    for (const v of [false, "true", 1, "yes", null, undefined, {}]) {
      expect(sanitizeBranding({ nameAr: "x", isLoyaltyEnabled: v })?.isLoyaltyEnabled).toBeUndefined();
    }
  });
});

describe("loyalty route", () => {
  it("requires a signed-in customer", () => {
    expect(isProtectedPath("/loyalty")).toBe(true);
    expect(isProtectedPath("/loyalty/anything")).toBe(true);
    expect(isProtectedPath("/loyaltyx")).toBe(false);
  });
});
