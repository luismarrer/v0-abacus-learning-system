import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it, vi } from "vitest"

type WorkerEvent = {
  respondWith?: (response: Promise<unknown>) => void
  waitUntil?: (work: Promise<unknown>) => void
}

function loadServiceWorker(options: {
  cache?: Record<string, ReturnType<typeof vi.fn>>
  cacheKeys?: string[]
  fetch?: ReturnType<typeof vi.fn>
} = {}) {
  const listeners = new Map<string, (event: WorkerEvent & { request?: unknown }) => void>()
  const cache = {
    addAll: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(true),
    keys: vi.fn().mockResolvedValue([]),
    match: vi.fn().mockResolvedValue(undefined),
    put: vi.fn().mockResolvedValue(undefined),
    ...options.cache,
  }
  const caches = {
    delete: vi.fn().mockResolvedValue(true),
    keys: vi.fn().mockResolvedValue(options.cacheKeys ?? []),
    open: vi.fn().mockResolvedValue(cache),
  }
  const fetch = options.fetch ?? vi.fn()
  const worker = {
    addEventListener: vi.fn((type: string, listener: (event: WorkerEvent) => void) => {
      listeners.set(type, listener)
    }),
    clients: { claim: vi.fn().mockResolvedValue(undefined) },
    location: { origin: "https://soroban.test" },
    skipWaiting: vi.fn().mockResolvedValue(undefined),
  }

  runInNewContext(
    readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"),
    { Array, Error, Promise, Set, URL, caches, fetch, self: worker },
  )

  return { cache, caches, fetch, listeners, worker }
}

function dispatchWaitUntil(
  listener: ((event: WorkerEvent) => void) | undefined,
): Promise<unknown> {
  let work: Promise<unknown> | undefined
  listener?.({ waitUntil: (promise) => { work = promise } })
  if (!work) throw new Error("Worker event did not register async work")
  return work
}

function dispatchFetch(
  listener: ((event: WorkerEvent & { request?: unknown }) => void) | undefined,
  request: unknown,
) {
  let response: Promise<unknown> | undefined
  let work: Promise<unknown> | undefined
  listener?.({
    request,
    respondWith: (promise) => { response = promise },
    waitUntil: (promise) => { work = promise },
  })
  if (!response) throw new Error("Worker fetch event did not register a response")
  if (!work) throw new Error("Worker fetch event did not register background work")
  return { response, work }
}

describe("offline service worker", () => {
  it("precaches the shell, raster icons, and discovered Next assets", async () => {
    const fetch = vi.fn(async (url: string) => new Response(
      url === "/"
        ? '<link href="/_next/static/app.css"><script src="/_next/static/app.js"></script>'
        : "asset",
      { status: 200 },
    ))
    const { cache, listeners, worker } = loadServiceWorker({ fetch })

    await dispatchWaitUntil(listeners.get("install"))

    expect(fetch).toHaveBeenCalledWith("/icon-192.png", { cache: "reload" })
    expect(fetch).toHaveBeenCalledWith("/icon-512.png", { cache: "reload" })
    expect(fetch).toHaveBeenCalledWith("/icon-maskable-512.png", { cache: "reload" })
    expect(cache.addAll).toHaveBeenCalledWith([
      "/_next/static/app.css",
      "/_next/static/app.js",
    ])
    expect(worker.skipWaiting).toHaveBeenCalledOnce()
  })

  it("prunes only stale Next assets after the current assets are cached", async () => {
    const staleAsset = { url: "https://soroban.test/_next/static/old.js" }
    const currentAsset = { url: "https://soroban.test/_next/static/app.js" }
    const cachedNavigation = { url: "https://soroban.test/tutorial" }
    const fetch = vi.fn(async (url: string) => new Response(
      url === "/"
        ? '<script src="/_next/static/app.js"></script>'
        : "asset",
      { status: 200 },
    ))
    const keys = vi.fn().mockResolvedValue([
      staleAsset,
      currentAsset,
      cachedNavigation,
    ])
    const { cache, listeners } = loadServiceWorker({
      cache: { keys },
      fetch,
    })

    await dispatchWaitUntil(listeners.get("install"))

    expect(cache.addAll).toHaveBeenCalledWith(["/_next/static/app.js"])
    expect(cache.addAll.mock.invocationCallOrder[0]).toBeLessThan(
      keys.mock.invocationCallOrder[0],
    )
    expect(cache.delete).toHaveBeenCalledOnce()
    expect(cache.delete).toHaveBeenCalledWith(staleAsset)
  })

  it("keeps cached assets when the shell exposes no current Next assets", async () => {
    const fetch = vi.fn(async () => new Response("app shell", { status: 200 }))
    const keys = vi.fn().mockResolvedValue([
      { url: "https://soroban.test/_next/static/last-known-good.js" },
    ])
    const { cache, listeners, worker } = loadServiceWorker({
      cache: { keys },
      fetch,
    })

    await dispatchWaitUntil(listeners.get("install"))

    expect(cache.addAll).toHaveBeenCalledWith([])
    expect(keys).not.toHaveBeenCalled()
    expect(cache.delete).not.toHaveBeenCalled()
    expect(worker.skipWaiting).toHaveBeenCalledOnce()
  })

  it("does not fail installation when stale-cache cleanup is unavailable", async () => {
    const fetch = vi.fn(async (url: string) => new Response(
      url === "/" ? '<script src="/_next/static/app.js"></script>' : "asset",
      { status: 200 },
    ))
    const keys = vi.fn().mockRejectedValue(new Error("Cache inspection blocked"))
    const { listeners, worker } = loadServiceWorker({
      cache: { keys },
      fetch,
    })

    await dispatchWaitUntil(listeners.get("install"))

    expect(worker.skipWaiting).toHaveBeenCalledOnce()
  })

  it("does not prune the working cache when current asset precaching fails", async () => {
    const fetch = vi.fn(async (url: string) => new Response(
      url === "/" ? '<script src="/_next/static/app.js"></script>' : "asset",
      { status: 200 },
    ))
    const addAll = vi.fn().mockRejectedValue(new Error("Asset unavailable"))
    const keys = vi.fn().mockResolvedValue([
      { url: "https://soroban.test/_next/static/last-known-good.js" },
    ])
    const { cache, listeners, worker } = loadServiceWorker({
      cache: { addAll, keys },
      fetch,
    })

    await expect(dispatchWaitUntil(listeners.get("install"))).rejects.toThrow(
      "Asset unavailable",
    )

    expect(keys).not.toHaveBeenCalled()
    expect(cache.delete).not.toHaveBeenCalled()
    expect(worker.skipWaiting).not.toHaveBeenCalled()
  })

  it("removes older app caches before claiming clients", async () => {
    const { caches, listeners, worker } = loadServiceWorker({
      cacheKeys: ["other-app", "soroban-studio-v2", "soroban-studio-v3"],
    })

    await dispatchWaitUntil(listeners.get("activate"))

    expect(caches.delete).toHaveBeenCalledOnce()
    expect(caches.delete).toHaveBeenCalledWith("soroban-studio-v2")
    expect(worker.clients.claim).toHaveBeenCalledOnce()
  })

  it("reconciles new deploy hashes after navigation without delaying the response", async () => {
    const staleAsset = { url: "https://soroban.test/_next/static/old.js" }
    const currentAsset = { url: "https://soroban.test/_next/static/new.js" }
    const cachedNavigation = { url: "https://soroban.test/" }
    let releasePrecache: (() => void) | undefined
    let markPrecacheStarted: (() => void) | undefined
    const precacheStarted = new Promise<void>((resolve) => {
      markPrecacheStarted = resolve
    })
    const addAll = vi.fn(() => new Promise<void>((resolve) => {
      releasePrecache = resolve
      markPrecacheStarted?.()
    }))
    const keys = vi.fn().mockResolvedValue([
      staleAsset,
      currentAsset,
      cachedNavigation,
    ])
    const fetch = vi.fn().mockResolvedValue(new Response(
      '<script src="/_next/static/new.js"></script>',
      {
        headers: { "content-type": "text/html; charset=utf-8" },
        status: 200,
      },
    ))
    const { cache, listeners } = loadServiceWorker({
      cache: { addAll, keys },
      fetch,
    })
    const request = {
      method: "GET",
      mode: "navigate",
      url: "https://soroban.test/",
    }

    const { response, work } = dispatchFetch(listeners.get("fetch"), request)
    const networkResponse = await response as Response
    await precacheStarted

    expect(await networkResponse.text()).toContain("/_next/static/new.js")
    expect(cache.delete).not.toHaveBeenCalled()
    releasePrecache?.()
    await work

    expect(addAll).toHaveBeenCalledWith(["/_next/static/new.js"])
    expect(cache.delete).toHaveBeenCalledOnce()
    expect(cache.delete).toHaveBeenCalledWith(staleAsset)
  })

  it("keeps navigation successful when runtime reconciliation fails", async () => {
    const addAll = vi.fn().mockRejectedValue(new Error("Network changed mid-deploy"))
    const keys = vi.fn().mockResolvedValue([
      { url: "https://soroban.test/_next/static/last-known-good.js" },
    ])
    const fetch = vi.fn().mockResolvedValue(new Response(
      '<script src="/_next/static/new.js"></script>',
      {
        headers: { "content-type": "text/html" },
        status: 200,
      },
    ))
    const { cache, listeners } = loadServiceWorker({
      cache: { addAll, keys },
      fetch,
    })

    const { response, work } = dispatchFetch(listeners.get("fetch"), {
      method: "GET",
      mode: "navigate",
      url: "https://soroban.test/",
    })

    await expect(response).resolves.toBeInstanceOf(Response)
    await expect(work).resolves.toBeDefined()
    expect(keys).not.toHaveBeenCalled()
    expect(cache.delete).not.toHaveBeenCalled()
  })

  it("serves the cached shell when navigation resolves with a server error", async () => {
    const fallback = { source: "last-known-good shell" }
    const fetch = vi.fn().mockResolvedValue(new Response("Service unavailable", {
      headers: { "content-type": "text/html" },
      status: 503,
    }))
    const match = vi.fn(async (request: unknown) => request === "/" ? fallback : undefined)
    const { cache, listeners } = loadServiceWorker({ cache: { match }, fetch })
    const request = {
      method: "GET",
      mode: "navigate",
      url: "https://soroban.test/",
    }

    const { response, work } = dispatchFetch(listeners.get("fetch"), request)

    await expect(response).resolves.toBe(fallback)
    await expect(work).resolves.toBeDefined()
    expect(match).toHaveBeenNthCalledWith(1, request)
    expect(match).toHaveBeenNthCalledWith(2, "/")
    expect(cache.addAll).not.toHaveBeenCalled()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it("returns the server error when no cached navigation fallback exists", async () => {
    const outage = new Response("Bad gateway", {
      headers: { "content-type": "text/html" },
      status: 502,
    })
    const fetch = vi.fn().mockResolvedValue(outage)
    const { listeners } = loadServiceWorker({ fetch })

    const { response, work } = dispatchFetch(listeners.get("fetch"), {
      method: "GET",
      mode: "navigate",
      url: "https://soroban.test/",
    })

    await expect(response).resolves.toBe(outage)
    await expect(work).resolves.toBeDefined()
  })

  it("falls back to the cached shell when navigation is offline", async () => {
    const fallback = { source: "cached shell" }
    const fetch = vi.fn().mockRejectedValue(new Error("offline"))
    const match = vi.fn(async (request: unknown) => request === "/" ? fallback : undefined)
    const { listeners } = loadServiceWorker({ cache: { match }, fetch })
    const { response, work } = dispatchFetch(listeners.get("fetch"), {
      method: "GET",
      mode: "navigate",
      url: "https://soroban.test/tutorial",
    })

    await expect(response).resolves.toBe(fallback)
    await expect(work).resolves.toBeUndefined()
    expect(match).toHaveBeenLastCalledWith("/")
  })

  it("serves a cached static asset without a network request", async () => {
    const cached = { source: "cache" }
    const fetch = vi.fn()
    const match = vi.fn().mockResolvedValue(cached)
    const { listeners } = loadServiceWorker({ cache: { match }, fetch })
    const request = {
      destination: "script",
      method: "GET",
      mode: "cors",
      url: "https://soroban.test/_next/static/app.js",
    }
    let response: Promise<unknown> | undefined

    listeners.get("fetch")?.({
      request,
      respondWith: (promise) => { response = promise },
    })

    await expect(response).resolves.toBe(cached)
    expect(match).toHaveBeenCalledWith(request)
    expect(fetch).not.toHaveBeenCalled()
  })
})
