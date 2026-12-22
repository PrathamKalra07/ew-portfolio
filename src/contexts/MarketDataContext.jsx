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
  const snapshotSymbolsRef = useRef(new Set())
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
    let snapshotInFlight = false
    let marketClosed = false
    let fallbackReason = 'stream_stale'
    lastLiveTickRef.current = null
    setLastLiveTickAt(null)

    async function loadLambdaSnapshot({ silent = false } = {}) {
      if (snapshotInFlight) return
      if (!silent) setStatus((current) => current === 'fallback' ? current : 'connecting')
      if (!symbols.length) {
        snapshotSymbolsRef.current.clear()
        setQuotes({})
        setError(null)
        if (!silent) setStatus('fallback')
        return
      }
      snapshotInFlight = true
      try {
        const { quotes: snapshot, failedSymbols } = await getBatchQuotes(symbols)
        if (!active || !fallbackActive) return
        if (!snapshot.length) throw new Error('The quote API returned no prices for the tracked stocks.')
        const restQuotes = Object.fromEntries(snapshot.map((quote) => [quote.symbol.toUpperCase(), quote]))
        const retainedSymbols = new Set(failedSymbols.filter((symbol) => snapshotSymbolsRef.current.has(symbol)))
        snapshotSymbolsRef.current = new Set([...Object.keys(restQuotes), ...retainedSymbols])
        setQuotes((current) => {
          const next = { ...restQuotes }
          const now = Date.now()
          for (const [symbol, quote] of Object.entries(current)) {
            const freshTick = quote.source === 'fargate' && quote.receivedAt && now - quote.receivedAt <= LIVE_TICK_FRESH_MS
            if (freshTick || (retainedSymbols.has(symbol) && !restQuotes[symbol])) next[symbol] = quote
          }
          return next
        })
        setError(null)
        setStatus('fallback')
        setNotice(failedSymbols.length
          ? { code: 'snapshot_partial', message: 'Some prices could not be refreshed. Showing the latest prices available.' }
          : quoteSnapshotNotice(fallbackReason))
      } catch (feedError) {
        if (!active || !fallbackActive) return
        if (symbols.some((symbol) => snapshotSymbolsRef.current.has(symbol))) {
          setError(null)
          setStatus('fallback')
          setNotice({ code: 'snapshot_stale', message: 'The latest quote refresh failed. Showing previously received prices.' })
        } else {
          setNotice(null)
          setError(feedError)
          setStatus('error')
        }
      } finally {
        snapshotInFlight = false
      }
    }

    function quoteSnapshotNotice(reason) {
      if (reason === 'market_closed') {
        return { code: reason, message: 'NSE is closed. Showing the latest available prices.' }
      }
      if (reason === 'stream_error') {
        return { code: reason, message: 'Showing quote snapshots while the live price stream reconnects.' }
      }
      return { code: reason, message: 'Showing quote snapshots while waiting for live price updates.' }
    }

    function startLambdaFallback(reason = 'stream_stale') {
      if (reason !== 'stream_stale' || !fallbackActive) fallbackReason = reason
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
        const quoteKey = tick.exchange === 'BSE' ? tick.id : symbol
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
          [quoteKey]: { ...current[quoteKey], ...tick, receivedAt, source: provider === 'mock' ? 'demo' : 'fargate' },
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
      onStatus(nextStatus) {
        if (active && !fallbackActive && nextStatus !== 'error') {
          setStatus((current) => current === 'fallback' ? current : nextStatus)
        }
      },
      onError(feedError) {
        if (!active) return
        if (hasMarketRestApi()) startLambdaFallback('stream_error')
        else {
          setError(feedError)
          setStatus('error')
        }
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
    snapshotSymbolsRef.current.clear()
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
    snapshotSymbolsRef.current.clear()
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
    getWatchlistQuote(item) {
      if (item.instrumentKey?.startsWith('BSE_EQ|')) return quotes[item.instrumentKey] || null
      return quotes[String(item.symbol).toUpperCase()] || null
    },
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
