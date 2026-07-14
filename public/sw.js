/* global self, caches */

const CACHE_VERSION = "soroban-studio-v3"
const STATIC_ASSET_PREFIX = "/_next/static/"
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-icon.png",
  "/icon-light-32x32.png",
  "/icon-dark-32x32.png",
]

function getStaticAssetUrls(html) {
  const urls = Array.from(html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi), (match) => match[1])
    .map((value) => new URL(value, self.location.origin))
    .filter((url) => url.origin === self.location.origin && url.pathname.startsWith(STATIC_ASSET_PREFIX))
    .map((url) => `${url.pathname}${url.search}`)

  return [...new Set(urls)]
}

async function pruneStaleStaticAssets(cache, currentStaticAssetUrls) {
  // Never empty a working static cache when asset discovery returns no results.
  if (currentStaticAssetUrls.length === 0) return

  const currentAssets = new Set(currentStaticAssetUrls)
  try {
    const cachedRequests = await cache.keys()
    const staleRequests = cachedRequests.filter((request) => {
      const url = new URL(request.url, self.location.origin)
      return url.origin === self.location.origin
        && url.pathname.startsWith(STATIC_ASSET_PREFIX)
        && !currentAssets.has(`${url.pathname}${url.search}`)
    })
    await Promise.all(staleRequests.map((request) => cache.delete(request)))
  } catch {
    // Cleanup failure must not discard a freshly precached offline shell.
  }
}

async function precacheAppShell() {
  const cache = await caches.open(CACHE_VERSION)
  const responses = await Promise.all(APP_SHELL.map(async (url) => {
    const response = await fetch(url, { cache: "reload" })
    if (!response.ok) throw new Error(`Unable to precache ${url}`)
    await cache.put(url, response.clone())
    return response
  }))
  const staticAssetUrls = getStaticAssetUrls(await responses[0].text())
  await cache.addAll(staticAssetUrls)
  await pruneStaleStaticAssets(cache, staticAssetUrls)
}

async function reconcileNavigationAssets(response) {
  if (!response.ok) return
  const contentType = response.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("text/html")) return

  try {
    const staticAssetUrls = getStaticAssetUrls(await response.text())
    if (staticAssetUrls.length === 0) return
    const cache = await caches.open(CACHE_VERSION)
    await cache.addAll(staticAssetUrls)
    await pruneStaleStaticAssets(cache, staticAssetUrls)
  } catch {
    // Runtime reconciliation is opportunistic and must not affect navigation.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    precacheAppShell()
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("soroban-studio-") && key !== CACHE_VERSION)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  )
})

async function cacheResponse(request, response) {
  if (response.ok && response.type === "basic") {
    try {
      const cache = await caches.open(CACHE_VERSION)
      await cache.put(request, response.clone())
    } catch {
      // A quota or storage restriction must not discard a valid network response.
    }
  }
  return response
}

async function cachedNavigationFallback(request, networkResponse) {
  try {
    const cache = await caches.open(CACHE_VERSION)
    return (await cache.match(request))
      ?? (await cache.match("/"))
      ?? networkResponse
  } catch {
    return networkResponse
  }
}

function handleNavigation(event) {
  const { request } = event
  const networkResult = fetch(request).then((response) => {
    let cacheCopy
    let reconciliationCopy
    try {
      cacheCopy = response.clone()
      reconciliationCopy = response.clone()
    } catch {
      // A valid network response still wins if cloning is unavailable.
    }
    return { cacheCopy, reconciliationCopy, response }
  })

  const responsePromise = networkResult
    .then(({ response }) => response.ok
      ? response
      : cachedNavigationFallback(request, response))
    .catch(() => cachedNavigationFallback(request))
  const maintenancePromise = networkResult
    .then(({ cacheCopy, reconciliationCopy }) => Promise.all([
      cacheCopy ? cacheResponse(request, cacheCopy) : undefined,
      reconciliationCopy ? reconcileNavigationAssets(reconciliationCopy) : undefined,
    ]))
    .catch(() => undefined)

  event.respondWith(responsePromise)
  event.waitUntil(maintenancePromise)
}

async function cacheFirstAsset(request) {
  try {
    const cache = await caches.open(CACHE_VERSION)
    const cached = await cache.match(request)
    if (cached) return cached
  } catch {
    // Fall through to the network when Cache Storage is unavailable.
  }
  const response = await fetch(request)
  return cacheResponse(request, response)
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === "navigate") {
    handleNavigation(event)
    return
  }

  if (
    url.pathname.startsWith(STATIC_ASSET_PREFIX)
    || ["font", "image", "script", "style"].includes(request.destination)
  ) {
    event.respondWith(cacheFirstAsset(request))
  }
})
