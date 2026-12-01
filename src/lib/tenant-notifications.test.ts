import { describe, expect, it, vi } from "vitest";
import type { AuthFetch } from "@/lib/session";
import { TenantApiError } from "@/lib/tenant-menu";
import {
  notificationsApi,
  notificationText,
  type CustomerNotificationItem,
} from "@/lib/tenant-notifications";

function envelope(data: unknown, init: { status?: number; isSuccess?: boolean } = {}) {
  return new Response(
    JSON.stringify({
      statusCode: init.status ?? 200,
      isSuccess: init.isSuccess ?? true,
      data,
      errors: null,
    }),
    { status: init.status ?? 200, headers: { "Content-Type": "application/json" } },
  );
}

/** Captures the calls the API client makes through the session's authFetch. */
function recordingAuthFetch(response: Response | (() => Response)) {
  const calls: { input: string; init?: RequestInit }[] = [];
  const authFetch: AuthFetch = async (input, init) => {
    calls.push({ input, init });
    return typeof response === "function" ? response() : response.clone();
  };
  return { authFetch, calls };
}

const sampleItem: CustomerNotificationItem = {
  notificationId: "n1",
  source: "Personal",
  category: "OrderTransaction",
  type: "OrderOutForDelivery",
  isRead: false,
  readAtUtc: null,
  titleAr: "طلبك في الطريق",
  titleEn: "Your order is on its way",
  bodyAr: "الكابتن قريب منك",
  bodyEn: "The courier is close by",
  imageUrl: null,
  referenceType: "Order",
  referenceId: "o1",
  actionUrl: "/orders/o1",
  metadata: null,
  createdAtUtc: "2026-12-01T10:00:00Z",
  createdAtLocal: "2026-12-01T12:00:00",
};

describe("notificationsApi.feed", () => {
  it("builds the keyset query from every filter", async () => {
    const { authFetch, calls } = recordingAuthFetch(
      envelope({ unreadCount: 2, timeZoneId: "Africa/Cairo", items: [sampleItem], nextCursor: "c2", hasMore: true }),
    );
    const feed = await notificationsApi.feed(authFetch, {
      cursor: "c1",
      pageSize: 20,
      category: "OfferCampaign",
      unreadOnly: true,
      sinceUtc: "2026-12-01T00:00:00Z",
    });
    expect(feed.items).toHaveLength(1);
    expect(feed.nextCursor).toBe("c2");
    const url = calls[0]?.input ?? "";
    expect(url).toContain("/api/v1/notifications?");
    expect(url).toContain("cursor=c1");
    expect(url).toContain("pageSize=20");
    expect(url).toContain("category=OfferCampaign");
    expect(url).toContain("unreadOnly=true");
    expect(url).toContain(encodeURIComponent("2026-12-01T00:00:00Z"));
  });

  it("omits the query string entirely with no params", async () => {
    const { authFetch, calls } = recordingAuthFetch(
      envelope({ unreadCount: 0, timeZoneId: "Africa/Cairo", items: [], nextCursor: null, hasMore: false }),
    );
    await notificationsApi.feed(authFetch);
    expect(calls[0]?.input).toBe("/api/v1/notifications");
  });
});

describe("notificationsApi read endpoints", () => {
  it("marks one notification read with a POST to its id", async () => {
    const { authFetch, calls } = recordingAuthFetch(envelope(null));
    await notificationsApi.markRead(authFetch, "abc-123");
    expect(calls[0]?.input).toBe("/api/v1/notifications/abc-123/read");
    expect(calls[0]?.init?.method).toBe("POST");
  });

  it("marks all read through the watermark endpoint", async () => {
    const { authFetch, calls } = recordingAuthFetch(envelope(null));
    await notificationsApi.markAllRead(authFetch);
    expect(calls[0]?.input).toBe("/api/v1/notifications/read-all");
    expect(calls[0]?.init?.method).toBe("POST");
  });

  it("reads the unread badge counter", async () => {
    const { authFetch, calls } = recordingAuthFetch(envelope({ unreadCount: 7 }));
    const result = await notificationsApi.unreadCount(authFetch);
    expect(result.unreadCount).toBe(7);
    expect(calls[0]?.input).toBe("/api/v1/notifications/unread-count");
  });
});

describe("notificationsApi.pushSubscriptions", () => {
  it("upserts a WebPush subscription with its keys, never an FCM shape", async () => {
    const { authFetch, calls } = recordingAuthFetch(
      envelope({ id: "sub-1", platform: "WebPush", preferredLanguage: "ar" }),
    );
    const record = await notificationsApi.upsertPushSubscription(authFetch, {
      platform: "WebPush",
      tokenOrEndpoint: "https://fcm.googleapis.com/fcm/send/xyz",
      preferredLanguage: "ar",
      p256dh: "BPx...",
      auth: "BTB...",
      deviceModel: "Chrome PWA",
    });
    expect(record.id).toBe("sub-1");
    const body = JSON.parse(String(calls[0]?.init?.body));
    expect(body.platform).toBe("WebPush");
    expect(body.p256dh).toBe("BPx...");
    expect(body.auth).toBe("BTB...");
    expect(calls[0]?.init?.method).toBe("POST");
  });

  it("deletes a subscription by id", async () => {
    const { authFetch, calls } = recordingAuthFetch(envelope(null));
    await notificationsApi.deletePushSubscription(authFetch, "sub-1");
    expect(calls[0]?.input).toBe("/api/v1/notifications/push-subscriptions/sub-1");
    expect(calls[0]?.init?.method).toBe("DELETE");
  });

  it("treats a 404 delete as already gone, per the guide", async () => {
    const gone = () =>
      new Response(
        JSON.stringify({ statusCode: 404, isSuccess: false, data: null, errors: { code: "Notification.SubscriptionNotFound" } }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
    const { authFetch } = recordingAuthFetch(gone);
    await expect(notificationsApi.deletePushSubscription(authFetch, "missing")).resolves.toBeUndefined();
  });

  it("still throws other delete failures", async () => {
    const failing = () =>
      new Response(
        JSON.stringify({ statusCode: 500, isSuccess: false, data: null, errors: null }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    const { authFetch } = recordingAuthFetch(failing);
    await expect(notificationsApi.deletePushSubscription(authFetch, "sub-1")).rejects.toBeInstanceOf(
      TenantApiError,
    );
  });
});

describe("notificationsApi.preferences", () => {
  it("patches only the toggles it is given", async () => {
    const { authFetch, calls } = recordingAuthFetch(
      envelope({
        orderUpdatesPushEnabled: true,
        loyaltyPushEnabled: true,
        marketingOffersPushEnabled: false,
        updatedAtUtc: "2026-12-01T12:00:00Z",
      }),
    );
    const updated = await notificationsApi.patchPreferences(authFetch, {
      marketingOffersPushEnabled: false,
    });
    expect(updated.marketingOffersPushEnabled).toBe(false);
    const body = JSON.parse(String(calls[0]?.init?.body));
    expect(body).toEqual({ marketingOffersPushEnabled: false });
    expect(calls[0]?.init?.method).toBe("PATCH");
  });
});

describe("notificationText", () => {
  it("picks the Arabic pair in ar and the English pair in en", () => {
    expect(notificationText(sampleItem, "ar")).toEqual({
      title: "طلبك في الطريق",
      body: "الكابتن قريب منك",
    });
    expect(notificationText(sampleItem, "en")).toEqual({
      title: "Your order is on its way",
      body: "The courier is close by",
    });
  });
});
