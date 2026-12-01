// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  browserPushState,
  storedPushSubscriptionId,
  rememberPushSubscriptionId,
  urlBase64ToUint8Array,
  vapidPublicKey,
  VAPID_PUBLIC_KEY_ENV,
} from "@/lib/web-push";

afterEach(() => {
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe("urlBase64ToUint8Array", () => {
  it("decodes URL-safe base64 without padding", () => {
    // "hello" is aGVsbG8 in standard base64; force the URL-safe alphabet too
    const bytes = urlBase64ToUint8Array("aGVsbG8");
    expect(Array.from(bytes)).toEqual([104, 101, 108, 108, 111]);
  });

  it("maps - and _ back to + and /", () => {
    const standard = urlBase64ToUint8Array("+/8=");
    const urlSafe = urlBase64ToUint8Array("-_8");
    expect(Array.from(urlSafe)).toEqual(Array.from(standard));
    expect(Array.from(urlSafe)).toEqual([251, 255]);
  });
});

describe("vapidPublicKey", () => {
  it("reads the deploy's public key and trims it", () => {
    vi.stubEnv(VAPID_PUBLIC_KEY_ENV, "  BKey123  ");
    expect(vapidPublicKey()).toBe("BKey123");
  });

  it("is empty when the deploy has no key, hiding the push CTA", () => {
    // A browser that supports push but a deploy without a VAPID key
    vi.stubEnv(VAPID_PUBLIC_KEY_ENV, "");
    Object.defineProperty(window.navigator, "serviceWorker", { value: {}, configurable: true });
    vi.stubGlobal("PushManager", class {});
    vi.stubGlobal("Notification", { permission: "default" });
    expect(vapidPublicKey()).toBe("");
    expect(browserPushState()).toBe("unconfigured");
  });
});

describe("storedPushSubscriptionId", () => {
  it("round-trips the subscription id for logout cleanup", () => {
    expect(storedPushSubscriptionId()).toBeNull();
    rememberPushSubscriptionId("sub-9");
    expect(storedPushSubscriptionId()).toBe("sub-9");
    rememberPushSubscriptionId(null);
    expect(storedPushSubscriptionId()).toBeNull();
  });

  it("refuses a corrupted value instead of sending it to the API", () => {
    window.localStorage.setItem("nawy-push-subscription-v1", "{not json");
    expect(storedPushSubscriptionId()).toBeNull();
  });
});
