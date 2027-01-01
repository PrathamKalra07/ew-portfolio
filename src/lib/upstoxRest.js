import { getAmplifySession } from './amplify'
import { queuedJsonFetch } from './httpClient'

const baseUrl = String(import.meta.env.VITE_MARKET_API_URL || import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const quotesPath = import.meta.env.VITE_MARKET_QUOTES_PATH || '/market/quotes'
const MAX_QUOTE_SYMBOLS = 100

async function request(path) {
  if (!baseUrl) throw new Error('VITE_MARKET_API_URL is not configured.')
  const session = await getAmplifySession()
  const token = session.tokens?.accessToken?.toString()
  const ttl = path.startsWith('/market/quotes') ? 4000 : 15000
  const { ok, status, payload } = await queuedJsonFetch(`${baseUrl}${path}`, {
    headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  }, { cacheTtlMs: ttl })
  if (!ok) {
    const detail = payload?.details?.message || payload?.details?.code || (typeof payload?.details === 'string' ? payload.details : '')
    const requestId = payload?.request_id ? ` [Request ${payload.request_id}]` : ''
    throw new Error(`${payload?.error || payload?.message || `Market API request failed (${status}).`}${detail ? `: ${detail}` : ''}${requestId}`)
  }
  return payload?.data ?? payload
}

function normalizeQuote(item, symbol) {
  const value = item?.data ?? item ?? {}
  const lastPrice = Number(value.price ?? value.last_price ?? value.ltp ?? value.lastPrice)
  if (!Number.isFinite(lastPrice)) return null
  const previousClose = Number(value.previous_close ?? value.previousClose ?? value.close)
  return {
    id: value.instrument_key || `NSE:${symbol}`,
    instrumentKey: value.instrument_key || value.instrumentKey || null,
    symbol: String(value.symbol || value.trading_symbol || symbol).toUpperCase(),
    name: value.name || symbol,
    exchange: value.exchange || 'NSE',
    price: lastPrice,
    previousClose: Number.isFinite(previousClose) ? previousClose : null,
    change: Number.isFinite(previousClose) ? lastPrice - previousClose : null,
    changePercent: previousClose > 0 ? ((lastPrice - previousClose) / previousClose) * 100 : null,
    open: Number(value.open ?? value.ohlc?.open) || null,
    high: Number(value.high ?? value.ohlc?.high) || null,
    low: Number(value.low ?? value.ohlc?.low) || null,
    volume: Number(value.volume ?? value.total_volume ?? value.ohlc?.volume) || null,
    averagePrice: Number(value.average_price ?? value.averagePrice) || null,
    yearHigh: Number(value.year_high ?? value.yearHigh) || null,
    yearLow: Number(value.year_low ?? value.yearLow) || null,
    updatedAt: value.updated_at || value.timestamp || null,
    source: value.source || 'lambda',
  }
}

async function requestQuoteBatch(symbols) {
  const separator = quotesPath.includes('?') ? '&' : '?'
  const payload = await request(`${quotesPath}${separator}symbols=${encodeURIComponent(symbols.join(','))}`)
  const rows = Array.isArray(payload) ? payload : payload?.quotes || payload?.stocks || Object.entries(payload || {}).map(([symbol, value]) => ({ symbol, ...value }))
  return rows.map((row, index) => normalizeQuote(row, row.symbol || symbols[index])).filter(Boolean)
}

export async function getBatchQuotes(symbols) {
  const requested = [...new Set(symbols.map((symbol) => String(symbol ?? '').trim().toUpperCase()).filter(Boolean))]
  const batches = []
  for (let start = 0; start < requested.length; start += MAX_QUOTE_SYMBOLS) {
    batches.push(requested.slice(start, start + MAX_QUOTE_SYMBOLS))
  }

  const results = await Promise.allSettled(batches.map(requestQuoteBatch))
  const quotes = []
  const failedSymbols = []
  let firstFailure
  for (const [index, result] of results.entries()) {
    if (result.status === 'fulfilled') {
      quotes.push(...result.value)
    } else {
      failedSymbols.push(...batches[index])
      firstFailure ??= result.reason
    }
  }
  if (!quotes.length && failedSymbols.length) {
    throw firstFailure ?? new Error('The tracked stock quotes could not be refreshed.')
  }
  return { quotes, failedSymbols }
}

export async function getMarketTrends({ limit = 3, minVolume = 1, includeSectors = false, includeIndices = false } = {}) {
  const params = new URLSearchParams({ limit: String(limit), min_volume: String(minVolume) })
  if (includeSectors) params.set('include_sectors', 'true')
  if (includeIndices) params.set('include_indices', 'true')
  const payload = await request(`/market/trends?${params}`)
  const normalizeRows = (rows) => (rows || []).map((row) => normalizeQuote(row, row.symbol)).filter(Boolean)
  return {
    gainers: normalizeRows(payload?.gainers),
    losers: normalizeRows(payload?.losers),
    sectors: payload?.sectors || [],
    indices: includeIndices ? (payload?.indices || []) : undefined,
    indicesError: payload?.indices_error || '',
    updatedAt: payload?.updated_at || null,
    universe: payload?.universe || 'NSE_EQ',
    coverage: Number(payload?.eligible_count) || 0,
    advances: Number(payload?.advances) || 0,
    declines: Number(payload?.declines) || 0,
    unchanged: Number(payload?.unchanged) || 0,
    averageChange: Number.isFinite(Number(payload?.average_change)) ? Number(payload.average_change) : null,
    partial: Boolean(payload?.partial),
    failedBatches: Number(payload?.failed_batches) || 0,
    cache: payload?.cache || null,
  }
}

export async function searchMarket(query, exchange = 'ALL') {
  const payload = await request(`/market/search?q=${encodeURIComponent(query)}&exchange=${encodeURIComponent(exchange)}&limit=12`)
  return payload?.instruments || []
}

export async function getMarketDetails(symbol, exchange = 'NSE') {
  const payload = await request(`/market/details?symbol=${encodeURIComponent(symbol)}&exchange=${encodeURIComponent(exchange)}`)
  return normalizeQuote(payload, symbol)
}

export async function getStockFundamentals(symbol, exchange = 'NSE') {
  return request(`/market/fundamentals?symbol=${encodeURIComponent(symbol)}&exchange=${encodeURIComponent(exchange)}`)
}

export function getStockCompanyStats(symbol, exchange, isin) {
  const params = new URLSearchParams({ symbol, exchange })
  if (isin) params.set('isin', isin)
  return request(`/market/company-stats?${params}`)
}

export async function getHistoricalCandles(symbol, { from, to, unit = 'days', interval = 1, exchange = 'NSE' } = {}) {
  const params = new URLSearchParams({ symbol, exchange, unit, interval: String(interval) })
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const payload = await request(`/market/historical?${params.toString()}`)
  return (payload?.candles || []).map((candle) => ({
    time: new Date(candle.timestamp),
    open: Number(candle.open),
    high: Number(candle.high),
    low: Number(candle.low),
    close: Number(candle.close),
    volume: Number(candle.volume) || 0,
  })).filter((candle) => Number.isFinite(candle.close) && !Number.isNaN(candle.time.getTime())).sort((a, b) => a.time - b.time)
}

export function isIndianMarketOpen(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  if (values.weekday === 'Sat' || values.weekday === 'Sun') return false
  const minutes = Number(values.hour) * 60 + Number(values.minute)
  return minutes >= 555 && minutes < 930
}

export function hasMarketRestApi() { return Boolean(baseUrl) }
