// Single entry point for browser persistence

export const storageKeys = {
  cart: "nawy-cart-v1",
  // Which account this browser's saved data belongs to: the basket, the checkout
  // contact fields, the order note. Absent means nobody has claimed them yet.
  // The key string predates the wider use; changing it would strand a stored owner.
  accountOwner: "nawy-cart-owner-v1",
  favorites: "nawy-favorites-v1",
  auth: "nawy-auth-v1",
  session: "nawy-session-v1",
  branding: "nawy-branding-v1",
  lang: "nawy-lang-v1",
  addresses: "nawy-addresses-v1",
  selectedAddress: "nawy-selected-address-v1",
  selectedBranch: "nawy-selected-branch-v1",
  deliveryDetails: "nawy-delivery-details-v1",
  orders: "nawy-orders-v1",
  coupon: "nawy-coupon-v1",
  // The points voucher chosen for this basket: it has to survive a checkout reload
  rewardRedemption: "nawy-reward-redemption-v1",
  orderNote: "nawy-order-note-v1",
  profile: "nawy-profile-v1",
  localCustomers: "nawy-local-customers-v1",
  localAccounts: "nawy-local-accounts-v1",
  accountPhone: "nawy-account-phone-v1",
  points: "nawy-points-v1",
  notifications: "nawy-notifications-v1",
  // The tenant API's id for this browser's WebPush subscription, kept so logout can delete the row
  pushSubscription: "nawy-push-subscription-v1",
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or disabled (private mode); state still works in memory
  }
}
