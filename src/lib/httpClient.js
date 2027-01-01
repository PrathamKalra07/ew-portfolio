/**
 * Shared HTTP client helper for SmartNifty frontend APIs.
 * - Limits total concurrent requests across all API modules (MAX_CONCURRENT = 4)
 *   so page loads never saturate AWS Lambda's concurrency ceiling.
 * - Deduplicates identical in-flight GET requests (fixes React StrictMode /
 *   multi-widget duplicate bursts like /watchlists and /watchlists/:id).
 * - Short TTL cache for GET JSON responses, automatically invalidated on writes.
 * - Automatic jittered retry for idempotent GETs on 503/429/502/504 or
 *   transient CORS-stripped 503 TypeErrors.
 */

const MAX_CONCURRENT = 4
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504])
const MAX_RETRIES = 3

let activeCount = 0
const waitQueue = []
const inFlightGets = new Map()
const getCache = new Map()

function acquireSlot() {
  if (activeCount < MAX_CONCURRENT) {
    activeCount += 1
    return Promise.resolve()
  }
  return new Promise((resolve) => waitQueue.push(resolve))
}

function releaseSlot() {
  activeCount = Math.max(0, activeCount - 1)
  if (waitQueue.length > 0 && activeCount < MAX_CONCURRENT) {
    activeCount += 1
    const next = waitQueue.shift()
    next()
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function invalidateCachePrefix(prefix) {
  if (!prefix) {
    getCache.clear()
    return
  }
  for (const key of getCache.keys()) {
    if (key.includes(prefix)) getCache.delete(key)
  }
}

async function rawFetchWithRetry(url, options, isIdempotent) {
  let attempt = 0
  while (true) {
    await acquireSlot()
    let response
    try {
      response = await fetch(url, options)
    } catch (err) {
      releaseSlot()
      // API Gateway 503 throttling responses can lack CORS headers, which browsers surface as TypeError.
      if (isIdempotent && attempt < MAX_RETRIES && err?.name !== 'AbortError') {
        attempt += 1
        await sleep(350 * (2 ** (attempt - 1)) + Math.floor(Math.random() * 200))
        continue
      }
      throw err
    }

    if (isIdempotent && RETRYABLE_STATUSES.has(response.status) && attempt < MAX_RETRIES) {
      releaseSlot()
      attempt += 1
      await sleep(350 * (2 ** (attempt - 1)) + Math.floor(Math.random() * 200))
      continue
    }

    try {
      const payload = response.status === 204 ? null : await response.json().catch(() => null)
      return { ok: response.ok, status: response.status, payload }
    } finally {
      releaseSlot()
    }
  }
}

/**
 * Perform a queued, deduplicated, retry-safe JSON request.
 * Returns { ok, status, payload }.
 */
export async function queuedJsonFetch(url, options = {}, { cacheTtlMs = 8000, invalidatePrefix = null } = {}) {
  const method = String(options.method || 'GET').toUpperCase()
  const isGet = method === 'GET'

  if (!isGet) {
    const result = await rawFetchWithRetry(url, options, false)
    if (invalidatePrefix !== false) {
      invalidateCachePrefix(invalidatePrefix)
    }
    return result
  }

  if (cacheTtlMs > 0) {
    const cached = getCache.get(url)
    if (cached && Date.now() < cached.expiresAt) {
      return cached.result
    }
  }

  if (inFlightGets.has(url)) {
    return inFlightGets.get(url)
  }

  const promise = rawFetchWithRetry(url, options, true)
    .then((result) => {
      if (result.ok && cacheTtlMs > 0) {
        getCache.set(url, { result, expiresAt: Date.now() + cacheTtlMs })
      }
      return result
    })
    .finally(() => {
      inFlightGets.delete(url)
    })

  inFlightGets.set(url, promise)
  return promise
}
