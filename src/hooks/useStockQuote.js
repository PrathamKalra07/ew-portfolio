import { useEffect, useState } from 'react'
import { getMarketDetails } from '../lib/upstoxRest'

function readQuoteTime(value) {
  if (!value) return null
  const millis = /^\d{10}(?:\d{3})?$/.test(String(value))
    ? Number(value) * (String(value).length === 10 ? 1000 : 1)
    : value
  const date = new Date(millis)
  return Number.isFinite(date.getTime()) ? date : null
}

export function useStockQuote(symbol, exchange, market) {
  const [snapshot, setSnapshot] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { marketOpen, setInstrumentSource } = market
  const instrumentKey = snapshot?.instrumentKey
  const subscriptionKey = exchange === 'BSE' ? instrumentKey : undefined

  useEffect(() => {
    if (exchange === 'BSE' && !subscriptionKey) return undefined
    setInstrumentSource('active-stock', [{ symbol, instrumentKey: subscriptionKey }])
    return () => setInstrumentSource('active-stock', [])
  }, [exchange, setInstrumentSource, subscriptionKey, symbol])

  useEffect(() => {
    let active = true
    let inFlight = false
    async function refresh() {
      if (inFlight) return
      inFlight = true
      try {
        const quote = await getMarketDetails(symbol, exchange)
        if (!quote || quote.exchange !== exchange || !(quote.price > 0)) throw new Error(`Quote unavailable for ${symbol} on ${exchange}.`)
        if (active) {
          setSnapshot(quote)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        inFlight = false
        if (active) setLoading(false)
      }
    }

    refresh()
    const timer = window.setInterval(refresh, marketOpen ? 60_000 : 5 * 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [exchange, marketOpen, symbol])

  const stream = exchange === 'BSE'
    ? instrumentKey && market.getWatchlistQuote({ symbol, instrumentKey })
    : market.getQuote(symbol)
  const streamTime = readQuoteTime(stream?.updatedAt)
  const snapshotTime = readQuoteTime(snapshot?.updatedAt)
  const live = exchange === 'NSE' && marketOpen && market.isLive(symbol)
  const useStream = stream?.price > 0 && (!stream.exchange || stream.exchange === exchange)
    && (live || !snapshot || (streamTime && (!snapshotTime || streamTime >= snapshotTime)))
  const quote = useStream ? { ...snapshot, ...stream, name: snapshot?.name || stream.name, instrumentKey: instrumentKey || stream.instrumentKey } : snapshot
  const updatedAt = useStream ? streamTime : snapshotTime
  const currentQuote = marketOpen && updatedAt && quote?.source !== 'demo' && quote?.price > 0
    ? { symbol, price: quote.price, updatedAt }
    : null

  return { quote, updatedAt, currentQuote, live: Boolean(useStream && live), loading, error }
}
