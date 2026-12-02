const CACHE_NAME = "system-serwisowy-v1";

// Essential core assets to cache immediately
const CORE_ASSETS = [
  "/",
  "/index.html",
];

// Install Event
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[Service Worker] Caching core assets...");
      return cache.addAll(CORE_ASSETS);
    })
  );
  // Force active immediately
  self.skipWaiting();
});

// Activate Event
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log("[Service Worker] Clearing old cache:", cache);
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch Event
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // 1. Skip API, WebSocket and Google Maps calls (Network Only)
  if (
    url.pathname.startsWith("/api") || 
    url.pathname.startsWith("/ws") || 
    url.hostname.includes("maps.googleapis.com") ||
    url.hostname.includes("google.com") ||
    event.request.method !== "GET"
  ) {
    return;
  }

  // 2. Cache-first strategy for other requests (static assets, images, bundle, fonts)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Fetch in background to update cache for next time (Stale-while-revalidate)
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, networkResponse);
              });
            }
          })
          .catch(() => {
            // Ignore background fetch failures
          });
        return cachedResponse;
      }

      // If not in cache, fetch from network and cache it
      return fetch(event.request)
        .then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== "basic") {
            return networkResponse;
          }

          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });

          return networkResponse;
        })
        .catch(() => {
          // If offline and request is for page navigation, fallback to root /index.html
          if (event.request.mode === "navigate") {
            return caches.match("/");
          }
        });
    })
  );
});

// Push event listener for Web Push Notifications
self.addEventListener("push", (event) => {
  if (!event.data) return;
  try {
    const data = event.data.json();
    const title = data.title || "Nowe zlecenie serwisowe!";
    const options = {
      body: data.body || "Przypisano Ci nowe zlecenie.",
      icon: data.icon || "/favicon.ico",
      badge: data.badge || "/favicon.ico",
      data: {
        url: data.url || "/",
        ticketId: data.ticketId
      },
      tag: data.tag || ("ticket-" + (data.ticketId || Date.now())),
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200]
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (err) {
    console.error("[Service Worker] Error handling push event:", err);
  }
});

// Notification click event handler
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

