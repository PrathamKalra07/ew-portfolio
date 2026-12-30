import { useEffect, useState } from 'react'
import { useMarketData } from '../../contexts/MarketDataContext'
import { getMarketDetails } from '../../lib/upstoxRest'
import DataSourceIndicator from '../DataSourceIndicator'
import TradeButtons from '../dashboard/TradeButtons'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const signedMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', signDisplay: 'exceptZero' })
const signedPercent = new Intl.NumberFormat('en-IN', {
  style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero',
})
const volumeFormat = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
const quoteTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const tradingDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'short', timeZone: 'Asia/Kolkata' })

function readQuoteTime(value) {
  if (!value) return null
  const millis = /^\d{10}(?:\d{3})?$/.test(String(value))
    ? Number(value) * (String(value).length === 10 ? 1000 : 1)
    : value
  const date = new Date(millis)
  return Number.isFinite(date.getTime()) ? date : null
}

function validPrice(value) {
  return Number.isFinite(value) && value > 0
}

function QuoteMetric({ label, children }) {
  return (
    <div className="border-t border-ink/[.07] px-4 py-3 sm:border-l sm:first:border-l-0 sm:px-5">
      <dt className="text-xs font-medium text-ink/65">{label}</dt>
      <dd className="mt-1 text-sm font-bold tabular-nums">{children ?? '—'}</dd>
    </div>
  )
}

export default function ForecastQuoteHeader({ symbol, onQuote }) {
  const { getQuote, isLive, marketOpen, setInstrumentSource } = useMarketData()
  const [snapshot, setSnapshot] = useState(undefined)

  useEffect(() => {
    setInstrumentSource('forecast-stock', [{ symbol }])
    return () => setInstrumentSource('forecast-stock', [])
  }, [setInstrumentSource, symbol])

  useEffect(() => {
    let active = true
    let inFlight = false
    async function refresh() {
      if (inFlight) return
      inFlight = true
      try {
        const quote = await getMarketDetails(symbol)
        if (active) setSnapshot(quote)
      } catch {
        if (active) setSnapshot((previous) => previous ?? null)
      } finally {
        inFlight = false
      }
    }

    refresh()
    const timer = window.setInterval(refresh, marketOpen ? 60_000 : 5 * 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [marketOpen, symbol])

  const marketQuote = getQuote(symbol)
  const marketTime = readQuoteTime(marketQuote?.updatedAt)
  const snapshotTime = readQuoteTime(snapshot?.updatedAt)
  const live = marketOpen && isLive(symbol) && validPrice(marketQuote?.price)
  const useMarketQuote = validPrice(marketQuote?.price)
    && (live || !validPrice(snapshot?.price) || (marketTime != null && (snapshotTime == null || marketTime >= snapshotTime)))
  const quote = useMarketQuote ? marketQuote : snapshot
  const updatedAt = useMarketQuote ? marketTime : snapshotTime
  const sessionSnapshot = updatedAt && snapshotTime && tradingDate.format(updatedAt) !== tradingDate.format(snapshotTime) ? null : snapshot
  const hasPrice = validPrice(quote?.price)
  const quoteTimestamp = updatedAt?.getTime()
  const quotePrice = quote?.price

  useEffect(() => {
    onQuote?.(marketOpen && validPrice(quotePrice) && quoteTimestamp
      ? { symbol, price: quotePrice, updatedAt: new Date(quoteTimestamp) }
      : null)
  }, [marketOpen, onQuote, quotePrice, quoteTimestamp, symbol])

  const company = snapshot?.name || quote?.name
  const previousClose = quote?.previousClose ?? sessionSnapshot?.previousClose
  const open = quote?.open ?? sessionSnapshot?.open
  const low = quote?.low ?? sessionSnapshot?.low
  const high = quote?.high ?? sessionSnapshot?.high
  const volume = quote?.volume ?? sessionSnapshot?.volume
  const change = hasPrice && validPrice(previousClose) ? quote.price - previousClose : null
  const changeTone = change > 0 ? 'text-emerald-700' : change < 0 ? 'text-rose-700' : 'text-ink/65'

  return (
    <div className="border-t border-ink/[.08] bg-white">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-4 py-5 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words text-2xl font-black tracking-tight sm:text-3xl">{symbol}</h2>
            <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-ink/70">{quote?.exchange || 'NSE'}</span>
            {live && <DataSourceIndicator source="fargate" />}
          </div>
          {company && company !== symbol && <p className="mt-1.5 text-sm text-ink/65">{company}</p>}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3">
          <div className="min-w-0 lg:text-right">
            <p className="text-xs font-semibold text-ink/65">Last traded price (LTP)</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 lg:justify-end">
              <p className="text-3xl font-black tracking-tight tabular-nums sm:text-4xl">{hasPrice ? money.format(quote.price) : '—'}</p>
              {change != null && (
                <p title="Change from previous close" className={`text-sm font-bold tabular-nums ${changeTone}`}>
                  {signedMoney.format(change)} ({signedPercent.format(change / previousClose)})
                </p>
              )}
            </div>
            <p className="mt-1 text-xs text-ink/65">
              {hasPrice
                ? updatedAt
                  ? <time dateTime={updatedAt.toISOString()}>Quote updated {quoteTime.format(updatedAt)} IST</time>
                  : 'Quote time unavailable'
                : snapshot === undefined ? 'Loading quote…' : 'Quote unavailable'}
            </p>
          </div>
          <TradeButtons symbol={symbol} />
        </div>
      </header>

      <dl className="grid grid-cols-2 bg-mist/30 sm:grid-cols-4">
        <QuoteMetric label="Previous close">{validPrice(previousClose) ? money.format(previousClose) : null}</QuoteMetric>
        <QuoteMetric label="Day open">{validPrice(open) ? money.format(open) : null}</QuoteMetric>
        <QuoteMetric label="Day range">{validPrice(low) && validPrice(high) ? `${money.format(low)}–${money.format(high)}` : null}</QuoteMetric>
        <QuoteMetric label="Day volume">{Number.isFinite(volume) && volume >= 0 ? volumeFormat.format(volume) : null}</QuoteMetric>
      </dl>
    </div>
  )
}
