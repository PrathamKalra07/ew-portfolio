import { useEffect, useState } from 'react'
import { getHistoricalCandles } from '../lib/upstoxRest'

const indiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' })
const indiaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const refreshMs = 5 * 60_000

export function useForecastProgress(symbol, from) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!symbol || !from) return undefined
    let active = true
    let inFlight = false
    setData(null)
    setError(false)

    async function refresh() {
      if (inFlight) return
      inFlight = true
      const now = new Date()
      const today = indiaDate.format(now)
      const beforeClose = indiaTime.format(now) < '15:30'
      const yesterday = new Date(now.getTime() - 86_400_000)
      const to = beforeClose ? indiaDate.format(yesterday) : today
      try {
        const options = { from, to }
        const [stock, calendar] = from > to ? [[], []] : await Promise.allSettled([
          getHistoricalCandles(symbol, options),
          getHistoricalCandles('NIFTY 50', { ...options, exchange: 'NSE_INDEX' })
            .catch(() => getHistoricalCandles(symbol === 'RELIANCE' ? 'TCS' : 'RELIANCE', options)),
        ]).then((results) => results.map((result) => result.status === 'fulfilled' ? result.value : null))
        if (!active) return

        const closes = new Map((stock || []).map(({ time, close }) => [indiaDate.format(time), close]))
        const sessions = [...new Set([...(calendar || []).map(({ time }) => indiaDate.format(time)), ...closes.keys()])]
          .filter((date) => date >= from && date <= to && date !== '2026-11-08').sort()
        setData((previous) => {
          const dateRange = { symbol, from, to, today, beforeClose }
          if (!sessions.length && previous?.symbol === symbol && previous.from === from) {
            return { ...previous, ...dateRange }
          }
          return { ...dateRange, closes, sessions }
        })
        setError(stock === null && calendar === null)
      } finally {
        inFlight = false
      }
    }

    refresh()
    const timer = window.setInterval(refresh, refreshMs)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [symbol, from])

  return { data: data?.symbol === symbol && data.from === from ? data : null, error }
}

export function withRecordedCloses(data, forecasts) {
  if (!data) return null
  const closes = new Map(data.closes)
  const sessions = new Set(data.sessions)
  for (const { asOfDate, close } of forecasts) {
    if (!asOfDate || asOfDate < data.from || asOfDate > data.to || asOfDate === '2026-11-08' || !(close > 0)) continue
    // The forecast used this verified close, so it also covers a missing candle response.
    if (!(closes.get(asOfDate) > 0)) closes.set(asOfDate, close)
    sessions.add(asOfDate)
  }
  return { ...data, closes, sessions: [...sessions].sort() }
}

export function forecastProgress(forecast, data, quote) {
  const { asOfDate, horizonDays, band80, close } = forecast
  if (!data || !asOfDate || horizonDays !== 5 || !(close > 0)) return null

  const { closes, sessions, today, beforeClose } = data
  const windowSessions = sessions.filter((date) => date > asOfDate).slice(0, horizonDays)
  const completed = windowSessions.length
  const targetDate = completed === horizonDays ? windowSessions.at(-1) : null
  const referenceClose = closes.get(asOfDate)
  if (!sessions.includes(asOfDate) || !(referenceClose > 0) || Math.abs(close / referenceClose - 1) > 0.001) {
    return { completed, targetDate, unavailable: true }
  }
  const prices = windowSessions.map((date) => closes.get(date))
  if (prices.some((price) => !(price > 0))) return { completed, targetDate, unavailable: true }

  const intraday = beforeClose && completed < horizonDays && today > asOfDate
    && quote?.updatedAt && indiaDate.format(quote.updatedAt) === today && quote.price > 0
  if (intraday) prices.push(quote.price)

  const returns = prices.map((price, index) => Math.log(price / (index ? prices[index - 1] : close)))
  let volatility = null
  if (returns.length >= 2) {
    const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length
    const variance = returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (returns.length - 1)
    volatility = Math.sqrt(252 * variance) * 100
  }

  return {
    completed,
    targetDate,
    intraday: Boolean(intraday),
    updatedAt: intraday ? quote.updatedAt : null,
    lastSession: intraday ? today : windowSessions.at(-1),
    volatility,
    inRange: volatility == null || !band80 ? null : volatility >= band80.lowPct && volatility <= band80.highPct,
    change: prices.length ? prices.at(-1) / close - 1 : null,
  }
}
