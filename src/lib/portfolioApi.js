import { getAmplifySession } from './amplify'
import { queuedJsonFetch } from './httpClient'

const baseUrl = String(import.meta.env.VITE_PORTFOLIO_API_URL || import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function request(path, options = {}) {
  if (!baseUrl) throw new Error('VITE_PORTFOLIO_API_URL is not configured.')
  const session = await getAmplifySession()
  const token = session.tokens?.accessToken?.toString()
  const { ok, status, payload } = await queuedJsonFetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  }, { cacheTtlMs: 8000, invalidatePrefix: '/portfolio' })
  if (!ok) {
    const error = new Error(payload?.message || `Portfolio request failed (${status}).`)
    error.code = payload?.code
    error.details = payload?.details || payload?.error
    let upstream
    try { upstream = typeof error.details === 'string' ? JSON.parse(error.details) : error.details } catch { upstream = null }
    if (upstream?.upstream_status === 400 && upstream?.upstox?.errors?.some((item) => /^EDIS is not validated\.?$/i.test(item.message || ''))) {
      error.code = 'EDIS_AUTHORIZATION_REQUIRED'
      error.message = 'Upstox requires delivery sell authorization. Activate DDPI in Upstox and wait for confirmation, then return to review and submit again.'
    }
    throw error
  }
  return payload
}

export async function beginUpstoxConnect() {
  const result = await request('/portfolio/connect')
  window.location.assign(result.authorization_url)
}

export function getUpstoxConnectionStatus() { return request('/portfolio/status') }
export function getPortfolio() { return request('/portfolio') }
export function disconnectUpstox() { return request('/portfolio/disconnect', { method: 'DELETE' }) }
export function placeOrder(order, idempotencyKey = crypto.randomUUID()) { return request('/portfolio/orders', { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey }, body: JSON.stringify(order) }) }
export function modifyOrder(order, idempotencyKey = crypto.randomUUID()) { return request('/portfolio/orders', { method: 'PUT', headers: { 'Idempotency-Key': idempotencyKey }, body: JSON.stringify(order) }) }
export function cancelOrder(orderId, idempotencyKey = crypto.randomUUID()) { return request(`/portfolio/orders?order_id=${encodeURIComponent(orderId)}`, { method: 'DELETE', headers: { 'Idempotency-Key': idempotencyKey } }) }
