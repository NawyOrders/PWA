import { describe, expect, it } from "vitest";
import nextConfig, { securityHeaders } from "../../next.config";

describe("security headers", () => {
  const byKey = Object.fromEntries(securityHeaders.map((h) => [h.key, h.value]));

  it("stops MIME sniffing and limits referrers", () => {
    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("only allows framing by the same origin", () => {
    expect(byKey["X-Frame-Options"]).toBe("SAMEORIGIN");
  });

  it("keeps geolocation for the address picker and blocks camera, microphone and payment", () => {
    const policy = byKey["Permissions-Policy"];
    expect(policy).toContain("geolocation=(self)");
    for (const feature of ["camera", "microphone", "payment"]) expect(policy).toContain(`${feature}=()`);
  });

  it("applies to every path and hides the framework header", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(rules[0].headers).toEqual(securityHeaders);
  });
});
