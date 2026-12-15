import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMarketData } from '../../contexts/MarketDataContext'
import { useNewsFeed } from '../../hooks/useNewsFeed'
import { useStockPrediction } from '../../hooks/usePredictions'
import { getHistoricalCandles, getMarketDetails } from '../../lib/upstoxRest'
import DataSourceIndicator from '../DataSourceIndicator'
import Icon from '../ui/Icon'
import TradingChart from './TradingChart'
import InstrumentNewsSection from '../news/InstrumentNewsSection'
import TradeButtons from './TradeButtons'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const timeframes = {
  '1D': { days: 5, unit: 'minutes', interval: 30, latestSessionOnly: true },
  '1M': { days: 31, unit: 'days', interval: 1 },
  '3M': { days: 93, unit: 'days', interval: 1 },
  '6M': { days: 186, unit: 'days', interval: 1 },
  '1Y': { days: 366, unit: 'days', interval: 1 },
}

function isoDate(date) {
  return date.toISOString().slice(0, 10)
}

function istDayKey(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date)
}

function Metric({ label, value, tone = '' }) {
  return <div className="p-4 sm:p-5"><p className="eyebrow">{label}</p><p className={`mt-2 text-sm font-black tabular-nums ${tone}`}>{value ?? '—'}</p></div>
}

export default function StockDetailPage() {
  const { symbol: encodedSymbol } = useParams()
  const symbol = decodeURIComponent(encodedSymbol || '').toUpperCase()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const exchange = searchParams.get('exchange')?.toUpperCase() === 'BSE' ? 'BSE' : 'NSE'
  const market = useMarketData()
  const [timeframe, setTimeframe] = useState('3M')
  const [details, setDetails] = useState(null)
  const [candles, setCandles] = useState([])
  const [detailsLoading, setDetailsLoading] = useState(true)
  const [chartLoading, setChartLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    market.setInstrumentSource('active-stock', [{ symbol }])
    return () => market.setInstrumentSource('active-stock', [])
  }, [market.setInstrumentSource, symbol])

  useEffect(() => {
    let active = true
    setDetailsLoading(true)
    setError('')
    getMarketDetails(symbol, exchange)
      .then((result) => { if (active) setDetails(result) })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setDetailsLoading(false) })
    return () => { active = false }
  }, [symbol, exchange])

  useEffect(() => {
    let active = true
    const cfg = timeframes[timeframe] || timeframes['3M']
    const to = new Date()
    const from = new Date(to)
    from.setDate(from.getDate() - cfg.days)
    setChartLoading(true)
    getHistoricalCandles(symbol, { from: isoDate(from), to: isoDate(to), unit: cfg.unit, interval: cfg.interval, exchange })
      .then((result) => {
        if (!active) return
        if (cfg.latestSessionOnly && result.length) {
          const latestDay = istDayKey(result.at(-1).time)
          setCandles(result.filter((candle) => istDayKey(candle.time) === latestDay))
        } else {
          setCandles(result)
        }
      })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setChartLoading(false) })
    return () => { active = false }
  }, [symbol, timeframe, exchange])

  const liveQuote = market.getQuote(symbol)
  const quote = liveQuote ? { ...details, ...liveQuote, name: details?.name || liveQuote.name } : details
  const news = useNewsFeed({ scope: 'stock', instrumentKey: details?.instrumentKey || details?.instrument_key || '', limit: 6 })
  const prediction = useStockPrediction(symbol)
  const latestForecast = prediction.data?.latest
  const change = quote?.changePercent
  const positive = change == null || change >= 0
  const latestCandle = candles.at(-1)
  const periodChange = useMemo(() => {
    if (candles.length < 2 || !candles[0].close) return null
    return ((candles.at(-1).close - candles[0].close) / candles[0].close) * 100
  }, [candles])
  const updatedAt = quote?.updatedAt ? new Date(quote.updatedAt) : null
  const validUpdatedAt = updatedAt && !Number.isNaN(updatedAt.getTime())

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => location.key === 'default' ? navigate('/overview') : navigate(-1)} className="inline-flex items-center gap-2 text-xs font-bold text-ink/45 hover:text-cobalt"><Icon name="chevron" className="h-4 w-4 rotate-180" />Back to market</button>

      <section className="relative overflow-hidden rounded-2xl border border-cobalt/10 bg-gradient-to-br from-[#fcfcff] via-[#f7f8ff] to-[#f1f7fa] p-6 shadow-soft sm:p-8">
        <div className="absolute inset-y-0 left-0 w-1 bg-cobalt" />
        {detailsLoading ? <div className="h-28 animate-pulse rounded-xl bg-mist/70" /> : (
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-md bg-cobalt/10 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-cobalt">{quote?.exchange || 'NSE'}</span><DataSourceIndicator source={market.getSource(symbol)} /></div>
              <h1 className="mt-4 text-4xl font-black tracking-[-.05em] sm:text-5xl">{symbol}</h1>
              <p className="mt-2 text-sm font-semibold text-ink/45">{quote?.name || location.state?.name || 'NSE equity'}</p>
            </div>
            <div className="lg:text-right">
              <p className="text-4xl font-black tracking-[-.045em] tabular-nums">{quote?.price != null ? money.format(quote.price) : '—'}</p>
              <p className={`mt-2 text-sm font-black ${change == null || change === 0 ? 'text-ink/45' : change > 0 ? 'text-emerald-600' : 'text-coral'}`}>{change == null ? 'Change unavailable' : `${change > 0 ? '▲ +' : change < 0 ? '▼ ' : '— '}${number.format(quote.change)} (${change > 0 ? '+' : ''}${number.format(change)}%)`}</p>
              {validUpdatedAt && <p className="mt-2 text-[10px] font-semibold text-ink/35">Updated {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(updatedAt)}</p>}
              <div className="mt-4 flex lg:justify-end"><TradeButtons key={`${exchange}:${symbol}`} symbol={symbol} exchange={exchange} /></div>
            </div>
          </div>
        )}
      </section>

      {error && <div className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">{error}</div>}

      <section className="surface overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-ink/[.07] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div><p className="eyebrow">Price history</p><h2 className="mt-2 text-lg font-black">{symbol} performance</h2>{periodChange != null && <p className={`mt-1 text-xs font-bold ${periodChange > 0 ? 'text-emerald-600' : periodChange < 0 ? 'text-coral' : 'text-ink/45'}`}>{periodChange > 0 ? '▲ +' : periodChange < 0 ? '▼ ' : '— '}{periodChange.toFixed(2)}% over selected period</p>}</div><div className="flex rounded-xl bg-mist p-1">{Object.keys(timeframes).map((item) => <button key={item} type="button" onClick={() => setTimeframe(item)} className={`rounded-lg px-4 py-2 text-[10px] font-bold ${timeframe === item ? 'bg-white text-cobalt shadow-sm' : 'text-ink/40 hover:text-ink'}`}>{item}</button>)}</div></div>
        <div className="p-4 sm:p-6">{chartLoading ? <div className="h-[470px] animate-pulse rounded-xl bg-mist/60" /> : candles.length ? <TradingChart candles={candles} intraday={timeframe === '1D'} currentPrice={quote?.price} priceUpdatedAt={quote?.updatedAt} live={market.isLive(symbol)} /> : <div className="grid h-[320px] place-items-center text-xs font-semibold text-ink/35">No historical candles available for this period.</div>}</div>
        <div className="grid border-t border-ink/[.07] sm:grid-cols-4"><Metric label="Period open" value={candles[0] ? money.format(candles[0].open) : null} /><Metric label="Latest close" value={latestCandle ? money.format(latestCandle.close) : null} /><Metric label="Period high" value={candles.length ? money.format(Math.max(...candles.map((item) => item.high))) : null} /><Metric label="Period volume" value={candles.length ? compact.format(candles.reduce((sum, item) => sum + item.volume, 0)) : null} /></div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_.6fr]">
        <div className="surface overflow-hidden"><div className="border-b border-ink/[.07] px-5 py-4 sm:px-6"><p className="eyebrow">Trading snapshot</p><h2 className="mt-2 text-lg font-black">Session data</h2></div><div className="grid divide-x-0 divide-y divide-ink/[.06] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"><Metric label="Open" value={quote?.open ? money.format(quote.open) : null} /><Metric label="Day high" value={quote?.high ? money.format(quote.high) : null} /><Metric label="Day low" value={quote?.low ? money.format(quote.low) : null} /><Metric label="Previous close" value={quote?.previousClose ? money.format(quote.previousClose) : null} /></div><div className="grid border-t border-ink/[.06] sm:grid-cols-3"><Metric label="Volume" value={quote?.volume ? compact.format(quote.volume) : null} /><Metric label="Average price" value={quote?.averagePrice ? money.format(quote.averagePrice) : null} /><Metric label="Absolute change" value={quote?.change != null ? money.format(quote.change) : null} tone={positive ? 'text-emerald-600' : 'text-coral'} /></div></div>
        <div className="surface overflow-hidden"><div className="border-b border-ink/[.07] px-5 py-4"><p className="eyebrow">Reference</p><h2 className="mt-2 text-lg font-black">Range & identity</h2></div><div className="divide-y divide-ink/[.06]"><Metric label="52-week high" value={quote?.yearHigh ? money.format(quote.yearHigh) : null} /><Metric label="52-week low" value={quote?.yearLow ? money.format(quote.yearLow) : null} /></div></div>
      </section>

      <section className="surface ai-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/[.07] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <p className="eyebrow">5-day volatility forecast</p>
            <DataSourceIndicator source="model" />
            {latestForecast?.universeTier != null && (
              <span className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${latestForecast.universeTier === 1 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                Tier {latestForecast.universeTier}
              </span>
            )}
          </div>
          {latestForecast && (
            <Link to={`/recommendations?symbol=${encodeURIComponent(symbol)}`} className="text-[10px] font-black text-cobalt hover:underline">
              Quantiles &amp; scored outcomes →
            </Link>
          )}
        </div>
        {prediction.loading ? (
          <div className="p-5"><div className="h-16 animate-pulse rounded-xl bg-mist/60" /></div>
        ) : latestForecast ? (
          <>
            <div className="grid divide-y divide-ink/[.06] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <Metric label="Predicted annual vol" value={latestForecast.predictedVolPct != null ? `${latestForecast.predictedVolPct.toFixed(2)}%` : null} />
              <Metric label="80% vol band (q10–q90)" value={latestForecast.band80 ? `${latestForecast.band80.lowPct.toFixed(1)}% – ${latestForecast.band80.highPct.toFixed(1)}%` : null} />
              <Metric label="5d expected swing" value={latestForecast.expectedMove5dPct != null ? `±${latestForecast.expectedMove5dPct.toFixed(2)}%` : null} />
              <Metric label="vs current 20d vol" value={latestForecast.volChangePct != null ? `${latestForecast.volChangePct > 0 ? '+' : ''}${latestForecast.volChangePct.toFixed(1)}%` : null} />
            </div>
            {latestForecast.universeTier === 2 && latestForecast.caveat && (
              <p className="border-t border-amber-200 bg-amber-50/70 px-5 py-2.5 text-[11px] font-semibold text-amber-800 sm:px-6">
                {latestForecast.caveat}
              </p>
            )}
          </>
        ) : (
          <p className="p-5 text-xs font-semibold text-ink/40 sm:px-6">
            {prediction.notFound ? `${symbol} is outside the volatility forecast universe or lacks 260 trading sessions.` : prediction.error || 'Forecast unavailable.'}
          </p>
        )}
      </section>

      <InstrumentNewsSection title={`${symbol} news`} description="Recent coverage and sentiment linked to this instrument." articles={news.articles} loading={news.loading} error={news.error} emptyMessage={`No indexed articles are available for ${symbol} yet.`} />
    </div>
  )
}
