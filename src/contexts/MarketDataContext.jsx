import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getMarketDataProvider, subscribeToMarketData } from '../lib/marketData'
import { getTrackedInstruments, getTrackedSymbols, setTrackedInstruments as persistTrackedInstruments, setTrackedSymbols as persistTrackedSymbols } from '../lib/marketStream'
import { getBatchQuotes, hasMarketRestApi, isIndianMarketOpen } from '../lib/upstoxRest'
import { getWatchlist, listWatchlists, normalizeWatchlistItems } from '../lib/watchlistApi'

const MarketDataContext = createContext(null)
const LIVE_TICK_FRESH_MS = Math.max(Number(import.meta.env.VITE_MARKET_TICK_STALE_MS) || 45_000, 10_000)
const STREAM_RETRY_MS = Math.max(Number(import.meta.env.VITE_MARKET_STREAM_RETRY_MS) || 10_000, 3_000)

export function MarketDataProvider({ children }) {
  const [quotes, setQuotes] = useState({})
  const [status, setStatus] = useState('connecting')
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [generation, setGeneration] = useState(0)
  const [symbols, setSymbols] = useState(getTrackedSymbols)
  const instrumentSourcesRef = useRef(new Map([['watchlist', getTrackedInstruments()]]))
  const [lastLiveTickAt, setLastLiveTickAt] = useState(null)
  const [freshnessClock, setFreshnessClock] = useState(Date.now)
  const lastLiveTickRef = useRef(null)
  const provider = getMarketDataProvider()
  const [marketOpen, setMarketOpen] = useState(isIndianMarketOpen)

  useEffect(() => {
    const timer = window.setInterval(() => setMarketOpen(isIndianMarketOpen()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setFreshnessClock(Date.now()), 5_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    let refreshTimer
    let fallbackTimer
    let reconnectTimer
    let fallbackActive = false
    let marketClosed = false
    lastLiveTickRef.current = null
    setLastLiveTickAt(null)

    async function loadLambdaSnapshot({ silent = false } = {}) {
      if (!silent) setStatus('connecting')
      if (!symbols.length) {
        setQuotes({})
        setError(null)
        if (!silent) setStatus('fallback')
        return
      }
      try {
        const snapshot = await getBatchQuotes(symbols)
        if (!active) return
        const restQuotes = Object.fromEntries(snapshot.map((quote) => [quote.symbol.toUpperCase(), quote]))
        setQuotes((current) => {
          const next = { ...restQuotes }
          for (const [symbol, quote] of Object.entries(current)) {
            if (quote.source === 'fargate' && quote.receivedAt && Date.now() - quote.receivedAt <= LIVE_TICK_FRESH_MS) next[symbol] = quote
          }
          return next
        })
        setError(null)
        if (!silent) setStatus('fallback')
      } catch (feedError) {
        if (active && !silent) { setError(feedError); setStatus('error') }
      }
    }

    function startLambdaFallback(reason = 'stream_stale') {
      if (reason === 'market_closed') {
        setNotice({ code: reason, message: 'NSE is closed today. Showing the latest available prices from Lambda / REST.' })
      } else if (reason === 'stream_error') {
        setNotice({ code: reason, message: 'The live Fargate price stream is unavailable. Showing Lambda / REST prices while it reconnects.' })
      } else {
        setNotice({ code: reason, message: 'No recent live price ticks were received. Showing Lambda / REST prices while the stream remains connected.' })
      }
      if (!active || fallbackActive || !hasMarketRestApi()) return
      fallbackActive = true
      loadLambdaSnapshot()
      refreshTimer = window.setInterval(() => loadLambdaSnapshot({ silent: true }), marketOpen ? 60_000 : 5 * 60_000)
    }

    function stopLambdaFallback() {
      fallbackActive = false
      window.clearInterval(refreshTimer)
      refreshTimer = undefined
    }

    const closeStream = subscribeToMarketData({
      instruments: symbols.map((symbol) => ({ symbol })),
      onSnapshot(snapshot) { setQuotes(Object.fromEntries(snapshot.map((quote) => [quote.symbol.toUpperCase(), { ...quote, source: provider === 'mock' ? 'demo' : 'fargate' }]))) },
      onTick(tick) {
        const receivedAt = Date.now()
        const symbol = tick.symbol.toUpperCase()
        lastLiveTickRef.current = receivedAt
        setLastLiveTickAt(receivedAt)
        setFreshnessClock(receivedAt)
        stopLambdaFallback()
        marketClosed = false
        setNotice(null)
        setError(null)
        setStatus('connected')
        setQuotes((current) => ({
          ...current,
          [symbol]: { ...current[symbol], ...tick, receivedAt, source: provider === 'mock' ? 'demo' : 'fargate' },
        }))
      },
      onMarketStatus(marketStatus) {
        const closedStatuses = ['NORMAL_CLOSE', 'CLOSING_START', 'CLOSING_END']
        marketClosed = closedStatuses.includes(marketStatus.status)
        setMarketOpen(!marketClosed)
        if (marketClosed) startLambdaFallback('market_closed')
        else if (marketStatus.status === 'NORMAL_OPEN') setNotice(null)
        else setNotice({ code: 'market_session', message: `NSE market status: ${String(marketStatus.status || 'unknown').replaceAll('_', ' ').toLowerCase()}.` })
      },
      onStatus: setStatus,
      onError(feedError) {
        setError(feedError)
        setStatus('error')
        startLambdaFallback('stream_error')
        if (!reconnectTimer) reconnectTimer = window.setTimeout(() => {
          if (active) setGeneration((current) => current + 1)
        }, STREAM_RETRY_MS)
      },
    })
    fallbackTimer = window.setInterval(() => {
      const lastTick = lastLiveTickRef.current
      if (!lastTick || Date.now() - lastTick > LIVE_TICK_FRESH_MS) startLambdaFallback(marketClosed ? 'market_closed' : 'stream_stale')
    }, 5_000)
    return () => {
      active = false
      window.clearInterval(refreshTimer)
      window.clearInterval(fallbackTimer)
      window.clearTimeout(reconnectTimer)
      closeStream?.()
    }
  }, [generation, marketOpen, provider, symbols])

  const updateSymbols = useCallback((value) => {
    const saved = persistTrackedSymbols(value)
    instrumentSourcesRef.current.set('watchlist', saved.map((symbol) => ({ symbol, instrumentKey: '' })))
    setSymbols(saved)
    setQuotes({})
    setError(null)
    setGeneration((current) => current + 1)
    return saved
  }, [])

  const updateInstruments = useCallback((value) => {
    const saved = persistTrackedInstruments(value)
    instrumentSourcesRef.current.set('watchlist', saved)
    const nextSymbols = [...new Set([...instrumentSourcesRef.current.values()].flat().map((item) => String(item?.symbol || item?.trading_symbol || '').trim().toUpperCase()).filter(Boolean))]
    setSymbols(nextSymbols)
    setQuotes({})
    setError(null)
    setGeneration((current) => current + 1)
    return saved
  }, [])

  const setInstrumentSource = useCallback((source, value) => {
    const sourceKey = String(source || '').trim()
    if (!sourceKey || sourceKey === 'watchlist') return []
    const rows = Array.isArray(value) ? value : []
    const instruments = rows.map((item) => ({
      symbol: String(typeof item === 'string' ? item : item?.symbol || item?.trading_symbol || item?.tradingsymbol || '').trim().toUpperCase().replace(/-EQ$/, ''),
      instrumentKey: String(typeof item === 'string' ? '' : item?.instrumentKey || item?.instrument_key || item?.instrument_token || '').trim(),
    })).filter((item) => item.symbol)
    if (instruments.length) instrumentSourcesRef.current.set(sourceKey, instruments)
    else instrumentSourcesRef.current.delete(sourceKey)
    const nextSymbols = [...new Set([...instrumentSourcesRef.current.values()].flat().map((item) => item.symbol).filter(Boolean))]
    setSymbols(nextSymbols)
    setGeneration((current) => current + 1)
    return instruments
  }, [])

  useEffect(() => {
    let active = true
    listWatchlists()
      .then((rows) => Promise.all(rows.map((row) => getWatchlist(row.id))))
      .then((payloads) => { if (active) updateInstruments(payloads.flatMap(normalizeWatchlistItems)) })
      .catch(() => { /* Watchlist UI reports its own API errors; retain cached subscriptions here. */ })
    return () => { active = false }
  }, [updateInstruments])

  const live = provider !== 'mock' && marketOpen && lastLiveTickAt != null && freshnessClock - lastLiveTickAt <= LIVE_TICK_FRESH_MS

  const value = useMemo(() => ({
    provider, status, connected: status === 'connected', error, notice, quotes, marketOpen,
    live, lastLiveTickAt,
    quoteList: Object.values(quotes), symbols, updateSymbols, updateInstruments, setInstrumentSource,
    getQuote(symbol) { return quotes[String(symbol).toUpperCase()] || null },
    getPrice(symbol, fallback) { return quotes[String(symbol).toUpperCase()]?.price ?? fallback },
    isLive(symbol) {
      const quote = quotes[String(symbol).toUpperCase()]
      return quote?.source === 'fargate' && quote.receivedAt && freshnessClock - quote.receivedAt <= LIVE_TICK_FRESH_MS
    },
    getSource(symbol) {
      if (provider === 'mock') return 'demo'
      const quote = quotes[String(symbol).toUpperCase()]
      return quote?.source === 'fargate' && quote.receivedAt && freshnessClock - quote.receivedAt <= LIVE_TICK_FRESH_MS ? 'fargate' : 'lambda'
    },
  }), [provider, status, error, notice, quotes, symbols, updateSymbols, updateInstruments, setInstrumentSource, marketOpen, live, lastLiveTickAt, freshnessClock])

  return <MarketDataContext.Provider value={value}>{children}</MarketDataContext.Provider>
}

export function useMarketData() {
  const value = useContext(MarketDataContext)
  if (!value) throw new Error('useMarketData must be used inside MarketDataProvider')
  return value
}
