import { useCallback, useEffect, useState } from 'react'
import { getPortfolio, getUpstoxConnectionStatus } from '../lib/portfolioApi'
import { getAccuracy, getPredictionHealth, getPredictions, getStockPrediction } from '../lib/predictionsApi'
import { getWatchlist, listWatchlists, normalizeWatchlistItems } from '../lib/watchlistApi'

function cleanSymbol(value) {
  return String(value || '').trim().toUpperCase().replace(/-EQ$/, '')
}

export function useTrackedPredictionSymbols(enabled = true) {
  const [symbols, setSymbols] = useState([])
  const [loading, setLoading] = useState(enabled)

  useEffect(() => {
    if (!enabled) return undefined
    let active = true

    async function load() {
      setLoading(true)
      const [watchlistResult, portfolioResult] = await Promise.allSettled([
        listWatchlists().then((rows) => Promise.all(rows.map((row) => getWatchlist(row.id)))),
        getUpstoxConnectionStatus().then((status) => (status?.connected ? getPortfolio() : null)),
      ])

      if (!active) return

      const collected = new Set()

      if (watchlistResult.status === 'fulfilled' && Array.isArray(watchlistResult.value)) {
        for (const item of watchlistResult.value.flatMap(normalizeWatchlistItems)) {
          const sym = cleanSymbol(item.symbol)
          if (sym) collected.add(sym)
        }
      }

      if (portfolioResult.status === 'fulfilled' && portfolioResult.value) {
        const holdings = Array.isArray(portfolioResult.value.holdings) ? portfolioResult.value.holdings : []
        const positions = Array.isArray(portfolioResult.value.positions) ? portfolioResult.value.positions : []
        for (const item of [...holdings, ...positions]) {
          const sym = cleanSymbol(item.trading_symbol || item.tradingsymbol || item.symbol)
          if (sym) collected.add(sym)
        }
      }

      setSymbols([...collected])
      setLoading(false)
    }

    load()
    return () => { active = false }
  }, [enabled])

  return { symbols, loading }
}

export function useModelEvidence() {
  const [accuracy, setAccuracy] = useState(null)
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async ({ refresh = false } = {}) => {
    setLoading(true)
    setError('')
    try {
      const [latest, hlth] = await Promise.allSettled([
        getPredictions({ limit: 1, order: 'desc' }),
        getPredictionHealth(),
      ])
      const activeModelVersion = latest.value?.predictions[0]?.modelVersion || null
      const acc = await getAccuracy({ modelVersion: activeModelVersion, refresh })
      setAccuracy(acc)
      setHealth(hlth.value ?? null)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  return { accuracy, health, loading, error, reload }
}

export function usePredictionsList(options = {}) {
  const { symbolsKey = '', symbols, tier = '', limit = 500, order = 'desc', enabled = true } = options
  const [data, setData] = useState({ asOfDate: null, count: 0, predictions: [], notFound: [] })
  const [loading, setLoading] = useState(Boolean(enabled))
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    if (!enabled) {
      setData({ asOfDate: null, count: 0, predictions: [], notFound: [] })
      setLoading(false)
      setError('')
      return
    }
    setLoading(true)
    setError('')
    try {
      const result = await getPredictions({ symbols, tier: tier || undefined, limit, order })
      setData(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [enabled, symbolsKey, tier, limit, order]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    reload()
  }, [reload])

  return { ...data, loading, error, reload }
}

export function useStockPrediction(symbol, refreshMs) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(Boolean(symbol))
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let active = true
    const clean = String(symbol || '').trim().toUpperCase()
    if (!clean) {
      setData(null)
      setLoading(false)
      setError('')
      setNotFound(false)
      return undefined
    }

    setLoading(true)
    setError('')
    setNotFound(false)

    async function refresh(initial = false) {
      try {
        const result = await getStockPrediction(clean)
        if (!active) return
        setData(result)
        setError('')
      } catch (requestError) {
        if (!active || !initial) return
        setData(null)
        setNotFound(requestError.status === 404)
        setError(requestError.message)
      } finally {
        if (active && initial) setLoading(false)
      }
    }

    refresh(true)
    const timer = refreshMs ? window.setInterval(() => refresh(), refreshMs) : null
    return () => {
      active = false
      if (timer !== null) window.clearInterval(timer)
    }
  }, [symbol, refreshMs])

  return { data, loading, error, notFound }
}
