const CACHE_NAME = "castd-v3" // A new name clears everything the old version kept.
const urlsToCache = ["/", "/manifest.json", "/icon-192.png", "/icon-512.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache)))
  self.skipWaiting()
})

const keep = (request, response) => {
  if (response.ok && !response.redirected) {
    const copy = response.clone()
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
  }
  return response
}

// Only pages and files that never change are kept. Answers from our server or the
// database always come from the network: a kept copy would show old counts and lists.
self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => keep(request, response))
        .catch(async () => (await caches.match(request)) || caches.match("/")),
    )
  } else if (url.pathname.startsWith("/_next/static/") || urlsToCache.includes(url.pathname)) {
    event.respondWith(caches.match(request).then((kept) => kept || fetch(request).then((response) => keep(request, response))))
  }
})

// Activate event - clean up old caches and take control immediately
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME) {
              return caches.delete(cacheName)
            }
          }),
        )
      })
      .then(() => {
        return self.clients.claim()
      }),
  )
})

// Push event - handle incoming push notifications
self.addEventListener("push", (event) => {
  if (!event.data) {
    return
  }

  const data = event.data.json()
  const options = {
    body: data.body,
    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/icon-192.png",
    data: data.data || {},
    actions: [
      {
        action: "view",
        title: "View",
        icon: "/icon-192.png",
      },
      {
        action: "dismiss",
        title: "Dismiss",
      },
    ],
    requireInteraction: true,
    tag: data.data?.type || "default",
  }

  event.waitUntil(self.registration.showNotification(data.title, options))
})

// Notification click event - handle notification interactions
self.addEventListener("notificationclick", (event) => {
  event.notification.close()

  const data = event.notification.data
  let url = "/"

  // Route to appropriate page based on notification type
  switch (data.type) {
    case "friend_request_received":
    case "friend_request_accepted":
      url = "/friends"
      break
    case "mutual_match":
      url = "/matches"
      break
    case "list_comment":
    case "list_like":
    case "list_shared":
      url = data.relatedId ? `/lists/detail?id=${data.relatedId}` : "/lists"
      break
    case "recommendation_added_to_wishlist":
      url = "/profile"
      break
    default:
      url = "/"
  }

  if (event.action === "view" || !event.action) {
    event.waitUntil(
      clients.matchAll({ type: "window" }).then((clientList) => {
        // Check if there's already a window/tab open
        for (const client of clientList) {
          if (client.url.includes(url) && "focus" in client) {
            return client.focus()
          }
        }
        // If no matching window, open a new one
        if (clients.openWindow) {
          return clients.openWindow(url)
        }
      }),
    )
  }

  // Mark notification as read
  if (data.notificationId) {
    fetch(`/api/notifications/${data.notificationId}/read`, {
      method: "PATCH",
    }).catch(console.error)
  }
})
