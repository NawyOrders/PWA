// The tenant API's customer orders & checkout contract (NawyOrders Tenant API
// v1), as the live Swagger describes it. Every enum crosses the wire as its
// name, not its ordinal, so the unions below are the source of truth; the
// normalizers also accept the ordinal forms an older build may still send, so a
// stale backend degrades to "unknown" instead of rendering the wrong status.

import type { PaymentMethodId } from "@/lib/data";

export const ORDER_STATUSES = [
  "New",
  "Accepted",
  "Rejected",
  "Preparing",
  "Ready",
  "OutForDelivery",
  "Completed",
  "CancelledByRestaurant",
  "Closed",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const FULFILMENT_TYPES = ["Delivery", "Pickup"] as const;
export type FulfilmentType = (typeof FULFILMENT_TYPES)[number];

export const PAYMENT_METHODS = ["Cash", "InstaPay", "MobileWallet"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  "CashDue",
  "AwaitingProof",
  "ProofSubmitted",
  "PaymentConfirmed",
  "ProofRejected",
  "RefundRequired",
  "Refunded",
  "Voided",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const COUPON_DISCOUNT_TYPES = ["Percentage", "FixedAmount", "FreeDelivery"] as const;
export type CouponDiscountType = (typeof COUPON_DISCOUNT_TYPES)[number];

export const CHECKOUT_OFFER_KINDS = ["SingleItem", "Combo", "DailyRecurring"] as const;
export type CheckoutOfferKind = (typeof CHECKOUT_OFFER_KINDS)[number];

export const LOYALTY_REWARD_TYPES = [
  "FreeMenuItem",
  "FixedDiscountVoucher",
  "PercentageDiscountVoucher",
  "FreeDeliveryVoucher",
] as const;
export type LoyaltyRewardType = (typeof LOYALTY_REWARD_TYPES)[number];

/** The order is still moving through the restaurant. */
const ACTIVE_STATUSES: readonly OrderStatus[] = [
  "New",
  "Accepted",
  "Preparing",
  "Ready",
  "OutForDelivery",
];

/** The order reached its final state, either delivered or stopped. */
const TERMINAL_STATUSES: readonly OrderStatus[] = [
  "Completed",
  "Rejected",
  "CancelledByRestaurant",
  "Closed",
];

// A raw enum value: the name the API sends today, or the ordinal an older build
// would have sent (the declaration order above is the ordinal order).
export type RawEnum = string | number | null | undefined;

function pick<T extends string>(values: readonly T[], raw: RawEnum): T | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) ? (values[raw] ?? null) : null;
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const ordinal = Number(trimmed);
    return values[ordinal] ?? null;
  }
  const exact = values.find((value) => value === trimmed);
  if (exact) return exact;
  const insensitive = values.find(
    (value) => value.toLowerCase() === trimmed.toLowerCase(),
  );
  return insensitive ?? null;
}

export const normalizeOrderStatus = (raw: RawEnum): OrderStatus | null =>
  pick(ORDER_STATUSES, raw);
export const normalizeFulfilmentType = (raw: RawEnum): FulfilmentType | null =>
  pick(FULFILMENT_TYPES, raw);
export const normalizePaymentMethod = (raw: RawEnum): PaymentMethod | null =>
  pick(PAYMENT_METHODS, raw);
export const normalizePaymentStatus = (raw: RawEnum): PaymentStatus | null =>
  pick(PAYMENT_STATUSES, raw);
export const normalizeCouponDiscountType = (raw: RawEnum): CouponDiscountType | null =>
  pick(COUPON_DISCOUNT_TYPES, raw);
export const normalizeCheckoutOfferKind = (raw: RawEnum): CheckoutOfferKind | null =>
  pick(CHECKOUT_OFFER_KINDS, raw);
export const normalizeLoyaltyRewardType = (raw: RawEnum): LoyaltyRewardType | null =>
  pick(LOYALTY_REWARD_TYPES, raw);

export function isActiveOrderStatus(raw: RawEnum): boolean {
  const status = normalizeOrderStatus(raw);
  return status !== null && ACTIVE_STATUSES.includes(status);
}

export function isTerminalOrderStatus(raw: RawEnum): boolean {
  const status = normalizeOrderStatus(raw);
  return status !== null && TERMINAL_STATUSES.includes(status);
}

/** The storefront's own payment ids, for the screens that predate the API enums. */
export function paymentMethodIdOf(raw: RawEnum): PaymentMethodId | undefined {
  const method = normalizePaymentMethod(raw);
  if (method === "Cash") return "cash";
  if (method === "InstaPay") return "instapay";
  if (method === "MobileWallet") return "wallet";
  return undefined;
}

/** The string POST /api/v1/orders expects for a storefront payment id. */
export function paymentMethodFor(paymentMethodId: PaymentMethodId): PaymentMethod {
  if (paymentMethodId === "instapay") return "InstaPay";
  if (paymentMethodId === "wallet") return "MobileWallet";
  return "Cash";
}

export function fulfilmentOf(raw: RawEnum): "delivery" | "pickup" {
  return normalizeFulfilmentType(raw) === "Pickup" ? "pickup" : "delivery";
}

// ---------------------------------------------------------------------------
// Shared payloads
// ---------------------------------------------------------------------------

export type OrderItemInput = {
  menuItemId: string;
  itemSizeId?: string | null;
  quantity: number;
  addOnIds?: string[] | null;
};

export type OrderOfferInput = {
  offerId: string;
  quantity: number;
};

export type DeliveryFeeEstimate = {
  isDeliverable: boolean;
  nearestBranchId: string | null;
  branchNameAr: string | null;
  branchNameEn: string | null;
  distanceKm: number;
  baseDeliveryFee: number;
  deliveryFeePerKm: number;
  deliveryFee: number;
};

export type CouponValidationRequest = {
  code: string;
  subTotal: number;
  deliveryFee: number;
  offerDiscountAmount?: number;
};

export type CouponValidationResponse = {
  couponId: string | null;
  code: string | null;
  discountType: CouponDiscountType | null;
  discountValue: number;
  productDiscountAmount: number;
  deliveryDiscountAmount: number;
  totalDiscountAmount: number;
  subTotal: number;
  deliveryFee: number;
  finalTotalPreview: number | null;
  endsAtUtc: string | null;
  allowOnDiscountedOffers: boolean;
};

export type StorefrontPaymentMethodOption = {
  paymentMethod: string;
  nameAr: string | null;
  nameEn: string | null;
  accountIdentifier: string | null;
  requiresVerificationProof: boolean;
  instructionsAr: string | null;
  instructionsEn: string | null;
};

// ---------------------------------------------------------------------------
// Preview quote (POST /api/v1/orders/preview)
// ---------------------------------------------------------------------------

export type PreviewOrderRequest = {
  fulfilmentType: FulfilmentType;
  branchId: string | null;
  latitude: number | null;
  longitude: number | null;
  items: OrderItemInput[];
  offers?: OrderOfferInput[] | null;
  couponCode?: string | null;
  rewardRedemptionId?: string | null;
};

export type CheckoutBranch = {
  branchId: string;
  nameAr: string | null;
  nameEn: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
};

export type CheckoutAppliedOffer = {
  offerId: string;
  kind: CheckoutOfferKind | null;
  titleAr: string | null;
  titleEn: string | null;
  quantity: number;
  originalAmount: number;
  discountedAmount: number;
  discountAmount: number;
};

export type CheckoutAppliedCoupon = {
  couponId: string;
  code: string | null;
  titleAr: string | null;
  titleEn: string | null;
  discountType: CouponDiscountType | null;
  discountValue: number;
  productDiscountAmount: number;
  deliveryDiscountAmount: number;
  totalDiscountAmount: number;
};

export type CheckoutAppliedLoyaltyReward = {
  redemptionId: string;
  rewardId: string;
  titleAr: string | null;
  titleEn: string | null;
  rewardType: LoyaltyRewardType | null;
  pointsSpent: number;
  productDiscountAmount: number;
  deliveryDiscountAmount: number;
  totalDiscountAmount: number;
};

export type LoyaltyUpsellNudge = {
  nudgeType: string | null;
  additionalSpendNeeded: number;
  extraPointsGain: number;
  messageAr: string | null;
  messageEn: string | null;
};

export type CheckoutLoyaltyPoints = {
  estimatedPoints: number;
  estimatedCurrencyValue: number;
  appliedMultiplier: number;
  currentPointsBalance: number;
  projectedPointsBalance: number;
  unlocksNextReward: boolean;
  unlockedRewardTitleAr: string | null;
  unlockedRewardTitleEn: string | null;
  upsellNudge: LoyaltyUpsellNudge | null;
};

export type CheckoutArrivalEta = {
  minMinutes: number;
  maxMinutes: number;
  estimatedEarliestAtUtc: string | null;
  estimatedLatestAtUtc: string | null;
};

export type CheckoutLineItem = {
  menuItemId: string;
  itemSizeId: string | null;
  itemName: string | null;
  sizeName: string | null;
  originalUnitPrice: number | null;
  unitPrice: number;
  lineDiscountAmount: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string | null;
  subtitleAr: string | null;
  subtitleEn: string | null;
  appliedOfferId: string | null;
  appliedOfferTitleAr: string | null;
  appliedOfferTitleEn: string | null;
  addOns: Array<{ addOnId: string; nameAr: string | null; nameEn: string | null; unitPrice: number }>;
};

/** The six-stage waterfall, as the server computed it. */
export type PreviewOrderResponse = {
  fulfilmentType: FulfilmentType | null;
  branch: CheckoutBranch | null;
  currency: string | null;
  originalSubTotal: number;
  offerDiscountAmount: number;
  subTotal: number;
  deliveryFee: number;
  couponDiscountAmount: number;
  loyaltyDiscountAmount: number;
  productDiscountAmount: number;
  deliveryDiscountAmount: number;
  discountAmount: number;
  totalSavingsAmount: number;
  netFoodAfterDiscounts: number;
  vatRate: number | null;
  vatAmount: number | null;
  payableAmount: number;
  total: number;
  estimatedLoyaltyPoints: number;
  appliedCouponCode: string | null;
  appliedRewardRedemptionId: string | null;
  appliedOffers: CheckoutAppliedOffer[];
  appliedCoupon: CheckoutAppliedCoupon | null;
  appliedLoyaltyReward: CheckoutAppliedLoyaltyReward | null;
  loyaltyPoints: CheckoutLoyaltyPoints | null;
  estimatedArrival: CheckoutArrivalEta | null;
  items: CheckoutLineItem[];
};

// ---------------------------------------------------------------------------
// Place order (POST /api/v1/orders)
// ---------------------------------------------------------------------------

export type PlaceOrderRequest = {
  fulfilmentType: FulfilmentType;
  branchId: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  addressLabel?: string | null;
  placeType?: string | null;
  recipientName?: string | null;
  contactPhone?: string | null;
  items: OrderItemInput[];
  offers?: OrderOfferInput[] | null;
  customerNotes: string | null;
  paymentMethod: PaymentMethod;
  couponCode: string | null;
  rewardRedemptionId?: string | null;
};

export type PlaceOrderPayment = {
  paymentId: string;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus | null;
  amount: number;
  currency: string | null;
  nameAr: string | null;
  nameEn: string | null;
  requiresVerificationProof: boolean;
  accountIdentifier: string | null;
  instructionsAr: string | null;
  instructionsEn: string | null;
  paymentExpiresAtUtc: string | null;
};

export type PlaceOrderResponse = {
  orderId: string;
  orderNumber: string | null;
  displayOrderNumber: string | null;
  status: OrderStatus | null;
  fulfilmentType: FulfilmentType | null;
  branchId: string | null;
  address: string | null;
  originalSubTotal: number;
  offerDiscountAmount: number;
  subTotal: number;
  deliveryFee: number;
  discountAmount: number;
  productDiscountAmount: number;
  deliveryDiscountAmount: number;
  couponDiscountAmount: number;
  loyaltyDiscountAmount: number;
  totalSavingsAmount: number;
  estimatedLoyaltyPoints: number;
  appliedCouponCode: string | null;
  appliedRewardRedemptionId: string | null;
  appliedOffers: CheckoutAppliedOffer[];
  appliedCoupon: CheckoutAppliedCoupon | null;
  appliedLoyaltyReward: CheckoutAppliedLoyaltyReward | null;
  total: number;
  vatRate: number | null;
  vatAmount: number | null;
  payment: PlaceOrderPayment | null;
  estimatedArrival: CheckoutArrivalEta | null;
  createdAtUtc: string | null;
  items: CheckoutLineItem[];
};

// ---------------------------------------------------------------------------
// Payment proof
// ---------------------------------------------------------------------------

export type PaymentProofEligibility = {
  orderId: string | null;
  canUpload: boolean;
  paymentStatus: PaymentStatus | null;
  attemptCount: number;
  maxAttempts: number;
  paymentExpiresAtUtc: string | null;
  lastRejectionReason: string | null;
  requiresVerificationProof: boolean;
};

export type PaymentProofUploadRequest = {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  retryReason?: string;
};

export type PaymentProofUploadTarget = {
  objectKey: string | null;
  uploadUrl: string | null;
  expiresAtUtc: string | null;
  contentType: string | null;
  maximumSizeBytes: number | null;
};

export type PaymentProofCompleteRequest = {
  objectKey: string;
  retryReason?: string;
};

// ---------------------------------------------------------------------------
// History, tracking, details, receipt, reorder
// ---------------------------------------------------------------------------

export type MyOrdersQuery = {
  fromDate?: string;
  toDate?: string;
  pageNumber?: number;
  pageSize?: number;
};

export type CustomerOrderListItem = {
  orderId: string;
  orderNumber: string | null;
  displayOrderNumber: string | null;
  status: OrderStatus | null;
  fulfilmentType: FulfilmentType | null;
  branchId: string | null;
  total: number;
  deliveryFee: number;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus | null;
  createdAtUtc: string;
  createdAtLocal: string | null;
  leadItemTitleAr: string | null;
  leadItemTitleEn: string | null;
  leadImageUrl: string | null;
  itemsSummaryAr: string | null;
  itemsSummaryEn: string | null;
  totalItemsQuantity: number;
  estimatedArrivalMinMinutes: number | null;
  estimatedArrivalMaxMinutes: number | null;
  isActiveOrder: boolean;
  canTrack: boolean;
  canReorder: boolean;
  requiresPaymentProofAction: boolean;
  paymentExpiresAtUtc: string | null;
};

export type MyOrdersResponse = {
  items: CustomerOrderListItem[];
  totalCount: number;
  activeOrdersCount: number;
  pastOrdersCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

export type TrackingItem = {
  orderItemId: string;
  menuItemId: string;
  itemSizeId: string | null;
  itemName: string | null;
  sizeName: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl: string | null;
  subtitleAr: string | null;
  subtitleEn: string | null;
};

export type TrackingStep = {
  stepNumber: number;
  key: string | null;
  titleAr: string | null;
  titleEn: string | null;
  isCompleted: boolean;
  isCurrent: boolean;
  completedAtUtc: string | null;
  completedAtLocal: string | null;
};

export type TrackingMapRoute = {
  branchId: string;
  branchNameAr: string | null;
  branchNameEn: string | null;
  branchAddress: string | null;
  branchLatitude: number | null;
  branchLongitude: number | null;
  deliveryAddress: string | null;
  addressLabel: string | null;
  placeType: string | null;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
};

export type TrackingPaymentBanner = {
  paymentId: string;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus | null;
  amount: number;
  currency: string | null;
  titleAr: string | null;
  titleEn: string | null;
  subtitleAr: string | null;
  subtitleEn: string | null;
  requiresPaymentProofAction: boolean;
  accountIdentifier: string | null;
  attemptCount: number;
  maxAttempts: number;
  lastRejectionReason: string | null;
  paymentExpiresAtUtc: string | null;
};

export type CustomerOrderTracking = {
  orderId: string;
  orderNumber: string | null;
  displayOrderNumber: string | null;
  status: OrderStatus | null;
  fulfilmentType: FulfilmentType | null;
  isActiveOrder: boolean;
  isTerminal: boolean;
  rejectionReason: string | null;
  cancellationReason: string | null;
  createdAtUtc: string;
  createdAtLocal: string | null;
  cancelledAtUtc: string | null;
  cancelledAtLocal: string | null;
  estimatedPrepMinutes: number | null;
  estimatedPrepReadyAtUtc: string | null;
  estimatedDeliveryMinutes: number | null;
  estimatedDeliveryAtUtc: string | null;
  estimatedArrivalMinMinutes: number | null;
  estimatedArrivalMaxMinutes: number | null;
  estimatedArrivalEarliestAtUtc: string | null;
  estimatedArrivalLatestAtUtc: string | null;
  remainingMinutes: number | null;
  mapRoute: TrackingMapRoute | null;
  items: TrackingItem[];
  steps: TrackingStep[];
  itemsSummaryAr: string | null;
  itemsSummaryEn: string | null;
  totalItemsQuantity: number;
  subTotal: number;
  deliveryFee: number;
  couponDiscountAmount: number;
  loyaltyDiscountAmount: number;
  discountAmount: number;
  vatAmount: number | null;
  total: number;
  currency: string | null;
  paymentBanner: TrackingPaymentBanner | null;
  contactPhone: string | null;
  branchPhone: string | null;
  restaurantContactPhone: string | null;
  restaurantWhatsAppUrl: string | null;
  restaurantNameAr: string | null;
  restaurantNameEn: string | null;
  restaurantLogoUrl: string | null;
};

export type OrderDetailsBill = {
  originalSubTotal: number;
  offerDiscountAmount: number;
  subTotal: number;
  deliveryFee: number;
  productDiscountAmount: number;
  deliveryDiscountAmount: number;
  couponDiscountAmount: number;
  loyaltyDiscountAmount: number;
  discountAmount: number;
  totalSavingsAmount: number;
  appliedCouponCode: string | null;
  vatRate: number | null;
  vatBaseAmount: number | null;
  vatAmount: number | null;
  total: number;
  currency: string | null;
};

export type OrderDetailsItem = {
  orderItemId: string;
  menuItemId: string;
  itemSizeId: string | null;
  itemName: string | null;
  sizeName: string | null;
  quantity: number;
  unitPrice: number;
  baseAndSizeUnitPrice: number;
  lineTotal: number;
  imageUrl: string | null;
  subtitleAr: string | null;
  subtitleEn: string | null;
  addOns: Array<{ addOnId: string; nameAr: string | null; nameEn: string | null; unitPrice: number }>;
};

export type OrderDetailsDestination = {
  fulfilmentType: FulfilmentType | null;
  customerName: string | null;
  contactPhone: string | null;
  address: string | null;
  addressLabel: string | null;
  placeType: string | null;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  branchId: string | null;
  branchNameAr: string | null;
  branchNameEn: string | null;
  branchAddress: string | null;
  branchPhone: string | null;
  branchLatitude: number | null;
  branchLongitude: number | null;
  customerNotes: string | null;
};

export type CustomerOrderDetails = {
  orderId: string;
  orderNumber: string | null;
  displayOrderNumber: string | null;
  status: OrderStatus | null;
  fulfilmentType: FulfilmentType | null;
  isActiveOrder: boolean;
  isTerminal: boolean;
  canTrack: boolean;
  canReorder: boolean;
  canDownloadReceipt: boolean;
  requiresPaymentProofAction: boolean;
  rejectionReason: string | null;
  cancellationReason: string | null;
  createdAtUtc: string;
  createdAtLocal: string | null;
  acceptedAtUtc: string | null;
  preparingAtUtc: string | null;
  readyAtUtc: string | null;
  outForDeliveryAtUtc: string | null;
  completedAtUtc: string | null;
  cancelledAtUtc: string | null;
  estimatedPrepMinutes: number | null;
  estimatedPrepReadyAtUtc: string | null;
  estimatedDeliveryMinutes: number | null;
  estimatedDeliveryAtUtc: string | null;
  actualFulfilmentMinutes: number | null;
  restaurant: {
    nameAr: string | null;
    nameEn: string | null;
    logoUrl: string | null;
    contactPhone: string | null;
    whatsAppUrl: string | null;
  } | null;
  destination: OrderDetailsDestination | null;
  totalItemsQuantity: number;
  leadItemTitleAr: string | null;
  leadItemTitleEn: string | null;
  leadImageUrl: string | null;
  itemsSummaryAr: string | null;
  itemsSummaryEn: string | null;
  items: OrderDetailsItem[];
  bill: OrderDetailsBill | null;
  payment: {
    paymentId: string;
    paymentMethod: PaymentMethod | null;
    paymentStatus: PaymentStatus | null;
    nameAr: string | null;
    nameEn: string | null;
    amount: number;
    currency: string | null;
    accountIdentifier: string | null;
    requiresVerificationProof: boolean;
    requiresPaymentProofAction: boolean;
    attemptCount: number;
    maxAttempts: number;
    lastRejectionReason: string | null;
    reviewedAtUtc: string | null;
    paymentExpiresAtUtc: string | null;
  } | null;
  contactPhone: string | null;
};

export type ReorderPreviewItem = {
  sourceOrderItemId: string;
  menuItemId: string;
  itemSizeId: string | null;
  itemNameAr: string | null;
  itemNameEn: string | null;
  sizeNameAr: string | null;
  sizeNameEn: string | null;
  imageUrl: string | null;
  quantity: number;
  isAvailable: boolean;
  unavailableReason: string | null;
  historicalUnitPrice: number;
  currentCatalogUnitPrice: number | null;
  currentEffectiveUnitPrice: number | null;
  historicalLineTotal: number;
  currentLineTotal: number | null;
  priceChanged: boolean;
  addOns: Array<{
    addOnId: string;
    nameAr: string | null;
    nameEn: string | null;
    isAvailable: boolean;
    historicalUnitPrice: number;
    currentUnitPrice: number | null;
    priceChanged: boolean;
  }>;
};

export type ReorderPreview = {
  sourceOrderId: string;
  sourceOrderNumber: string | null;
  sourceDisplayOrderNumber: string | null;
  fulfilmentType: FulfilmentType | null;
  branchId: string | null;
  branchNameAr: string | null;
  branchNameEn: string | null;
  isBranchAvailable: boolean;
  deliveryAddress: string | null;
  addressLabel: string | null;
  placeType: string | null;
  deliveryLatitude: number | null;
  deliveryLongitude: number | null;
  canReorder: boolean;
  allItemsAvailable: boolean;
  hasPriceChanges: boolean;
  historicalOfferExpired: boolean;
  totalHistoricalItemsCount: number;
  availableItemsCount: number;
  unavailableItemsCount: number;
  droppedAddOnsCount: number;
  historicalSubTotal: number;
  currentOriginalSubTotal: number;
  currentOfferDiscountAmount: number;
  currentEstimatedSubTotal: number;
  subTotalDifference: number;
  currency: string | null;
  items: ReorderPreviewItem[];
  cartItems: OrderItemInput[];
  matchedOffers: Array<{ offerId: string; quantity: number }>;
};

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** The first key of the envelope's `errors` map, which is what the UI keys off. */
export function firstErrorKey(
  errors: Record<string, string> | null | undefined,
): string | null {
  if (!errors) return null;
  const keys = Object.keys(errors);
  return keys.length > 0 ? keys[0] : null;
}

export type CheckoutDiscountKind = "coupon" | "loyalty";

/**
 * Which discount a refused quote points at. A quantity drop can push the cart
 * under the coupon's minimum or drop the voucher's target item, and the cart has
 * to drop that discount instead of showing a total the server will not charge.
 */
export function invalidDiscountKind(
  status: number,
  errors: Record<string, string> | null | undefined,
): CheckoutDiscountKind | null {
  if (status !== 422) return null;
  const key = firstErrorKey(errors) ?? "";
  if (key.startsWith("Coupon.")) return "coupon";
  if (key.startsWith("Loyalty.")) return "loyalty";
  return null;
}
