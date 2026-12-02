// Browser WebPush subscription lifecycle (W3C Push API + VAPID), following the
// Module 05 guide: subscribe through the active service worker, upsert the
// endpoint + keys to the tenant API, persist the returned subscription id so
// logout can delete the row before the session token is dropped.

import type { AuthFetch } from "@/lib/session";
import { readStorage, storageKeys, writeStorage } from "@/lib/storage";
import { notificationsApi } from "@/lib/tenant-notifications";

export const VAPID_PUBLIC_KEY_ENV = "NEXT_PUBLIC_VAPID_PUBLIC_KEY";

export function vapidPublicKey(): string {
  // Literal access so Next.js inlines the value into the browser bundle;
  // a computed process.env[name] is undefined on the client.
  return (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
}

/** A deploy without a VAPID key cannot subscribe; the UI hides the CTA then. */
export function webPushConfigured(): boolean {
  return vapidPublicKey() !== "";
}

export function webPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export type BrowserPushState =
  | "unsupported"
  | "unconfigured"
  | "prompt"
  | "enabled"
  | "denied";

export function browserPushState(): BrowserPushState {
  if (!webPushSupported()) return "unsupported";
  if (!webPushConfigured()) return "unconfigured";
  if (Notification.permission === "granted") return "enabled";
  if (Notification.permission === "denied") return "denied";
  return "prompt";
}

/** VAPID keys arrive as URL-safe base64; PushManager wants bytes. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = globalThis.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

export function storedPushSubscriptionId(): string | null {
  if (typeof window === "undefined") return null;
  const value = readStorage<string | null>(storageKeys.pushSubscription, null);
  return typeof value === "string" && value ? value : null;
}

export function rememberPushSubscriptionId(id: string | null): void {
  if (typeof window === "undefined") return;
  writeStorage(storageKeys.pushSubscription, id);
}

function deviceModel(): string {
  return (typeof navigator !== "undefined" ? navigator.userAgent : "").slice(0, 120);
}

/**
 * Asks for permission (when not already granted), subscribes the active
 * service worker's PushManager with the deploy's VAPID key, and upserts the
 * endpoint to the tenant API. Returns the persisted subscription id, or null
 * when the browser, the deploy, or the user declines.
 */
export async function subscribeBrowserWebPush(
  authFetch: AuthFetch,
  preferredLanguage: "ar" | "en",
): Promise<string | null> {
  if (!webPushSupported() || !webPushConfigured()) return null;

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") return null;

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey()) as BufferSource,
  });

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return null;

  const record = await notificationsApi.upsertPushSubscription(authFetch, {
    platform: "WebPush",
    tokenOrEndpoint: json.endpoint,
    preferredLanguage,
    p256dh: json.keys.p256dh,
    auth: json.keys.auth,
    deviceModel: deviceModel(),
  });

  rememberPushSubscriptionId(record.id);
  return record.id;
}

/**
 * Logout cleanup, per the guide's lifecycle: DELETE the server row before the
 * auth token is cleared, then drop the browser subscription. Missing server
 * rows (404) and missing local subscriptions are both fine.
 */
export async function detachBrowserPushSubscription(
  authFetch: AuthFetch,
): Promise<void> {
  const id = storedPushSubscriptionId();
  if (id) {
    try {
      await notificationsApi.deletePushSubscription(authFetch, id);
    } catch {
      // Logout continues either way; the row expires server-side
    }
  }
  rememberPushSubscriptionId(null);
  if (webPushSupported()) {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      await subscription?.unsubscribe();
    } catch {
      // Best-effort local cleanup only
    }
  }
}
