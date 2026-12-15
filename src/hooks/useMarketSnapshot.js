import { useEffect, useMemo, useState } from 'react'
import { getMarketTrends } from '../lib/upstoxRest'

export function useMarketSnapshot() {
  const [trends, setTrends] = useState({ gainers: [], losers: [], universe: 'NIFTY_500', coverage: 0, advances: 0, declines: 0, unchanged: 0, averageChange: null, updatedAt: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      setError('')
      try {
        const result = await getMarketTrends({ limit: 10, minVolume: 1 })
        if (active) setTrends(result)
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    const timer = window.setInterval(load, 60_000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])

  return useMemo(() => {
    return {
      gainers: trends.gainers,
      losers: trends.losers,
      advances: trends.advances,
      declines: trends.declines,
      unchanged: trends.unchanged,
      coverage: trends.coverage,
      universe: trends.universe,
      averageChange: trends.averageChange,
      updatedAt: trends.updatedAt,
      partial: trends.partial,
      loading,
      error,
    }
  }, [trends, loading, error])
}
