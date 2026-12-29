import { useEffect, useMemo, useState } from 'react'
import { getPortfolio, getUpstoxConnectionStatus } from '../lib/portfolioApi'
import { getHistoricalCandles } from '../lib/upstoxRest'
import { analyzePortfolio, closeSeries, equityHoldings } from '../lib/workbenchMetrics'

const indiaDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' })
const indiaTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const dayMs = 86_400_000

export function useWorkbenchPortfolio(enabled) {
  const [snapshot, setSnapshot] = useState({ status: 'idle' })
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!enabled) return undefined
    let active = true

    async function load() {
      setSnapshot({ status: 'loading' })
      try {
        const connection = await getUpstoxConnectionStatus()
        if (!active) return
        if (connection?.connected === false) {
          setSnapshot({ status: 'disconnected' })
          return
        }
        if (!connection?.connected) throw new Error('Could not verify your Upstox connection.')
        const portfolio = await getPortfolio()
        if (!active) return
        if (!Array.isArray(portfolio?.holdings)) throw new Error('The broker response did not include holdings.')
        const holdings = equityHoldings(portfolio)
        const fetchedAt = Date.now()
        setSnapshot({ status: holdings.entries.length ? 'history' : 'ready', holdings, fetchedAt })
        if (!holdings.entries.length) return

        const now = new Date()
        const options = {
          from: indiaDay.format(new Date(now.getTime() - 135 * dayMs)),
          to: indiaDay.format(new Date(now.getTime() - (indiaTime.format(now) < '16:00' ? dayMs : 0))),
        }
        const tasks = [{ id: 'market', symbol: 'NIFTY 50', exchange: 'NSE_INDEX' }, ...holdings.entries]
        const series = new Map()
        let next = 0
        async function worker() {
          while (active && next < tasks.length) {
            const { id, symbol, exchange } = tasks[next++]
            try {
              const candles = await getHistoricalCandles(symbol, { ...options, exchange })
              if (active) series.set(id, closeSeries(candles))
            } catch {
              // A failed symbol stays unavailable without discarding other holdings.
            }
          }
        }
        await Promise.all(Array.from({ length: Math.min(4, tasks.length) }, worker))
        if (active) setSnapshot({ status: 'ready', holdings, series, fetchedAt })
      } catch (error) {
        if (active) setSnapshot({ status: error.code === 'BROKER_TOKEN_EXPIRED' ? 'disconnected' : 'error', error: error.message })
      }
    }

    load()
    return () => { active = false }
  }, [enabled, refresh])

  const risk = useMemo(() => snapshot.series
    ? analyzePortfolio(snapshot.holdings, snapshot.series, snapshot.series.get('market'))
    : null, [snapshot])

  return { ...snapshot, risk, reload: () => setRefresh((current) => current + 1) }
}
