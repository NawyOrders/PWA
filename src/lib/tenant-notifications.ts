// Customer Notification Center, push subscriptions and preferences.
// Endpoints and shapes follow the Module 05 guide:
// GET /api/v1/notifications (2-stream keyset feed), /unread-count,
// /{id}/read, /read-all, /push-subscriptions (POST upsert, DELETE by id),
// and /preferences (GET/PATCH). Every call needs the customer JWT, so they all
// go through the session's AuthFetch; guests are never offered a call.

import type { AuthFetch } from "@/lib/session";
import { TenantApiError, tenantRequest } from "@/lib/tenant-menu";

// String enums everywhere: the API rejects numeric enum values with 422
export type CustomerNotificationCategory =
  | "OrderTransaction"
  | "PaymentTransaction"
  | "OfferCampaign"
  | "LoyaltyAndStreak";

export type CustomerNotificationType =
  | "OrderPlaced"
  | "OrderAccepted"
  | "OrderRejected"
  | "OrderPreparing"
  | "OrderReadyForPickup"
  | "OrderOutForDelivery"
  | "OrderPickedUp"
  | "OrderDelivered"
  | "OrderCancelled"
  | "PaymentProofConfirmed"
  | "PaymentProofRejected"
  | "PromotionalOfferLaunched"
  | "DailyHappyHourLaunched"
  | "PromoCouponLaunched"
  | "WelcomeBonusAwarded"
  | "LoyaltyPointsEarned"
  | "LoyaltyTierUpgraded"
  | "ReferralBonusEarned"
  | "StreakMilestoneReached"
  | "StreakShieldUsed"
  | "StreakAtRisk24h"
  | "PointsExpiringSoon7d";

export type CustomerNotificationItem = {
  notificationId: string;
  source: "Personal" | "Broadcast";
  category: CustomerNotificationCategory;
  type: CustomerNotificationType;
  isRead: boolean;
  readAtUtc: string | null;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  imageUrl: string | null;
  referenceType: string | null;
  referenceId: string | null;
  /** Deep link inside the storefront, e.g. /orders/{id}/upload-proof */
  actionUrl: string | null;
  /** Already-parsed JSON object; never a string that still needs parsing */
  metadata: Record<string, unknown> | null;
  createdAtUtc: string;
  createdAtLocal: string;
};

export type CustomerNotificationFeedResponse = {
  unreadCount: number;
  timeZoneId: string;
  items: CustomerNotificationItem[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type CustomerNotificationPreferences = {
  orderUpdatesPushEnabled: boolean;
  loyaltyPushEnabled: boolean;
  marketingOffersPushEnabled: boolean;
  updatedAtUtc: string;
};

export type CustomerNotificationPreferencesPatch = Partial<
  Pick<
    CustomerNotificationPreferences,
    | "orderUpdatesPushEnabled"
    | "loyaltyPushEnabled"
    | "marketingOffersPushEnabled"
  >
>;

export type WebPushSubscriptionUpsert = {
  platform: "WebPush";
  tokenOrEndpoint: string;
  preferredLanguage: "ar" | "en";
  /** Base64Url client ECDH public key; WebPush only, FCM platforms must omit it */
  p256dh: string;
  /** Base64Url 16-byte auth secret; WebPush only */
  auth: string;
  deviceModel?: string;
};

export type PushSubscriptionRecord = {
  id: string;
  platform?: string;
  tokenSha256?: string;
  preferredLanguage?: "ar" | "en";
  subscribedTopic?: string | null;
  deviceModel?: string | null;
  updatedAtUtc?: string;
};

export type FeedParams = {
  cursor?: string | null;
  pageSize?: number;
  category?: "ALL" | CustomerNotificationCategory;
  unreadOnly?: boolean;
  sinceUtc?: string | null;
};

function feedQuery(params: FeedParams): string {
  const search = new URLSearchParams();
  if (params.cursor) search.set("cursor", params.cursor);
  if (params.pageSize) search.set("pageSize", String(params.pageSize));
  if (params.category) search.set("category", params.category);
  if (params.unreadOnly) search.set("unreadOnly", "true");
  if (params.sinceUtc) search.set("sinceUtc", params.sinceUtc);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export const notificationsApi = {
  /** Keyset-paginated 2-stream inbox; pass sinceUtc for reconnect catch-up. */
  feed(authFetch: AuthFetch, params: FeedParams = {}) {
    return tenantRequest<CustomerNotificationFeedResponse>(
      `/api/v1/notifications${feedQuery(params)}`,
      undefined,
      authFetch,
    );
  },

  unreadCount(authFetch: AuthFetch) {
    return tenantRequest<{ unreadCount: number }>(
      "/api/v1/notifications/unread-count",
      undefined,
      authFetch,
    );
  },

  /** Idempotent: reading an already-read notification is a 200, not an error. */
  markRead(authFetch: AuthFetch, notificationId: string) {
    return tenantRequest<null>(
      `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: "POST" },
      authFetch,
    );
  },

  markAllRead(authFetch: AuthFetch) {
    return tenantRequest<null>(
      "/api/v1/notifications/read-all",
      { method: "POST" },
      authFetch,
    );
  },

  /**
   * Atomic upsert by token digest: re-POSTing rebinds the device to the
   * signed-in customer (shared-device safe) and re-syncs the offer topic when
   * preferredLanguage changed. Persist data.id for logout cleanup.
   */
  upsertPushSubscription(authFetch: AuthFetch, body: WebPushSubscriptionUpsert) {
    return tenantRequest<PushSubscriptionRecord>(
      "/api/v1/notifications/push-subscriptions",
      { method: "POST", body: JSON.stringify(body) },
      authFetch,
    );
  },

  /**
   * Logout cleanup. A missing row (404 Notification.SubscriptionNotFound) is
   * documented as safe to ignore, so it resolves instead of throwing.
   */
  async deletePushSubscription(
    authFetch: AuthFetch,
    subscriptionId: string,
  ): Promise<void> {
    try {
      await tenantRequest<null>(
        `/api/v1/notifications/push-subscriptions/${encodeURIComponent(subscriptionId)}`,
        { method: "DELETE" },
        authFetch,
      );
    } catch (error) {
      if (error instanceof TenantApiError && error.status === 404) return;
      throw error;
    }
  },

  preferences(authFetch: AuthFetch) {
    return tenantRequest<CustomerNotificationPreferences>(
      "/api/v1/notifications/preferences",
      undefined,
      authFetch,
    );
  },

  /** At least one toggle is required; sending an empty patch is a 422. */
  patchPreferences(
    authFetch: AuthFetch,
    patch: CustomerNotificationPreferencesPatch,
  ) {
    return tenantRequest<CustomerNotificationPreferences>(
      "/api/v1/notifications/preferences",
      { method: "PATCH", body: JSON.stringify(patch) },
      authFetch,
    );
  },
};

/** Localized title/body pair for one item. */
export function notificationText(
  item: Pick<CustomerNotificationItem, "titleAr" | "titleEn" | "bodyAr" | "bodyEn">,
  lang: "ar" | "en",
): { title: string; body: string } {
  return lang === "ar"
    ? { title: item.titleAr, body: item.bodyAr }
    : { title: item.titleEn, body: item.bodyEn };
}
