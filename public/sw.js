const VERSION = "nawy-orders-v3";

const CORE = [
  "/",
  "/offline",
  "/manifest.webmanifest",
  "/icons/logo.svg",
  "/images/burger.webp",
  "/images/banner.webp",
];

// Account and checkout pages must never be written to the HTTP cache
const PRIVATE_PREFIXES = [
  "/profile",
  "/checkout",
  "/orders",
  "/addresses",
  "/settings",
  "/notifications",
  "/favorites",
  "/login",
];

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !isPrivatePath(url.pathname)) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const offline = await caches.match("/offline");
          return offline || caches.match("/");
        }),
    );
    return;
  }

  const isStatic =
    url.pathname.startsWith("/_next/static") ||
    url.pathname.startsWith("/_next/image") ||
    url.pathname.startsWith("/images") ||
    url.pathname.startsWith("/icons") ||
    url.pathname.startsWith("/og");

  if (isStatic) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});

// Web Push (W3C, VAPID): Tenant.Api encrypts with RFC 8291 aes128gcm and the
// payload arrives already localized to the subscription's preferredLanguage.
// Shape: { title, body, image, actionUrl, category, type, referenceType,
// referenceId, metadataJson }
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload;
  try {
    payload = event.data.json();
  } catch {
    return;
  }

  // Order pushes replace each other on the lock screen instead of stacking
  const isOrder = payload.referenceType === "Order" && payload.referenceId;
  const tag = isOrder
    ? `order_${payload.referenceId}`
    : `${payload.type || "nawy"}_${Date.now()}`;

  event.waitUntil(
    self.registration.showNotification(payload.title || "Nawy Orders", {
      body: payload.body || "",
      image: payload.image || undefined,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag,
      renotify: true,
      data: {
        actionUrl: payload.actionUrl || "/",
        category: payload.category,
        type: payload.type,
        referenceType: payload.referenceType,
        referenceId: payload.referenceId,
      },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.actionUrl) || "/";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if ("focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        return clients.openWindow(targetUrl);
      }),
  );
});
