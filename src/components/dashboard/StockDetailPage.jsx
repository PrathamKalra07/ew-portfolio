import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Activity, ArrowLeft, ChartNoAxesCombined } from 'lucide-react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useMarketData } from '../../contexts/MarketDataContext'
import { useNewsFeed } from '../../hooks/useNewsFeed'
import { useStockQuote } from '../../hooks/useStockQuote'
import { outsideNewsUniverseMessage } from '../../lib/newsApi'
import { getHistoricalCandles } from '../../lib/upstoxRest'
import InstrumentNewsSection from '../news/InstrumentNewsSection'
import StockFundamentalsSection from './StockFundamentalsSection'
import StockQuoteHeader from './StockQuoteHeader'
import TradeButtons from './TradeButtons'
import TradingChart from './TradingChart'

const StockForecastSection = lazy(() => import('../forecast/StockForecastSection'))

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
const views = [
  { id: 'details', label: 'Details', icon: ChartNoAxesCombined },
  { id: 'forecast', label: 'Forecast', icon: Activity },
]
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

function DetailsSection({ symbol, exchange, quote, live, timeframe, setTimeframe }) {
  const [candles, setCandles] = useState([])
  const [chartLoading, setChartLoading] = useState(true)
  const [error, setError] = useState('')
  const news = useNewsFeed({ scope: 'stock', instrumentKey: quote?.instrumentKey, limit: 6 })
  const sectorNews = useNewsFeed({
    scope: 'stock',
    instrumentKey: news.sector ? quote?.instrumentKey : undefined,
    limit: 6,
    view: 'sector',
  })
  useEffect(() => {
    let active = true
    const cfg = timeframes[timeframe] || timeframes['3M']
    const to = new Date()
    const from = new Date(to)
    from.setDate(from.getDate() - cfg.days)
    setChartLoading(true)
    setError('')
    setCandles([])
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

  const latestCandle = candles.at(-1)
  const periodChange = useMemo(() => {
    if (candles.length < 2 || !candles[0].close) return null
    return ((candles.at(-1).close - candles[0].close) / candles[0].close) * 100
  }, [candles])
  const positive = (quote?.change ?? 0) >= 0

  return (
    <>
      {error && <p role="status" className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">{error}</p>}
      <section className="surface overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-ink/[.07] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div><p className="eyebrow">Price history</p><h2 className="mt-2 text-lg font-black">{symbol} performance</h2>{periodChange != null && <p className={`mt-1 text-xs font-bold ${periodChange > 0 ? 'text-emerald-600' : periodChange < 0 ? 'text-coral' : 'text-ink/45'}`}>{periodChange > 0 ? '▲ +' : periodChange < 0 ? '▼ ' : '— '}{periodChange.toFixed(2)}% over selected period</p>}</div><div className="flex w-fit max-w-full flex-wrap rounded-xl bg-mist p-1">{Object.keys(timeframes).map((item) => <button key={item} type="button" onClick={() => setTimeframe(item)} className={`rounded-lg px-3 py-2 text-[10px] sm:px-4 font-bold ${timeframe === item ? 'bg-white text-cobalt shadow-sm' : 'text-ink/40 hover:text-ink'}`}>{item}</button>)}</div></div>
        <div className="p-4 sm:p-6">{chartLoading ? <div className="h-[470px] animate-pulse rounded-xl bg-mist/60" /> : candles.length ? <TradingChart candles={candles} intraday={timeframe === '1D'} currentPrice={quote?.price} priceUpdatedAt={quote?.updatedAt} live={live} /> : <div className="grid h-[320px] place-items-center text-xs font-semibold text-ink/35">No historical candles available for this period.</div>}</div>
        <div className="grid border-t border-ink/[.07] sm:grid-cols-4"><Metric label="Period open" value={candles[0] ? money.format(candles[0].open) : null} /><Metric label="Latest close" value={latestCandle ? money.format(latestCandle.close) : null} /><Metric label="Period high" value={candles.length ? money.format(Math.max(...candles.map((item) => item.high))) : null} /><Metric label="Period volume" value={candles.length ? compact.format(candles.reduce((sum, item) => sum + item.volume, 0)) : null} /></div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_.6fr]">
        <div className="surface overflow-hidden"><div className="border-b border-ink/[.07] px-5 py-4 sm:px-6"><p className="eyebrow">Trading snapshot</p><h2 className="mt-2 text-lg font-black">Session data</h2></div><div className="grid divide-x-0 divide-y divide-ink/[.06] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"><Metric label="Open" value={quote?.open ? money.format(quote.open) : null} /><Metric label="Day high" value={quote?.high ? money.format(quote.high) : null} /><Metric label="Day low" value={quote?.low ? money.format(quote.low) : null} /><Metric label="Previous close" value={quote?.previousClose ? money.format(quote.previousClose) : null} /></div><div className="grid border-t border-ink/[.06] sm:grid-cols-3"><Metric label="Volume" value={quote?.volume ? compact.format(quote.volume) : null} /><Metric label="Average price" value={quote?.averagePrice ? money.format(quote.averagePrice) : null} /><Metric label="Absolute change" value={quote?.change != null ? money.format(quote.change) : null} tone={positive ? 'text-emerald-600' : 'text-coral'} /></div></div>
        <div className="surface overflow-hidden"><div className="border-b border-ink/[.07] px-5 py-4"><p className="eyebrow">Reference</p><h2 className="mt-2 text-lg font-black">Range & identity</h2></div><div className="divide-y divide-ink/[.06]"><Metric label="52-week high" value={quote?.yearHigh ? money.format(quote.yearHigh) : null} /><Metric label="52-week low" value={quote?.yearLow ? money.format(quote.yearLow) : null} /></div></div>
      </section>

      <StockFundamentalsSection symbol={symbol} exchange={exchange} instrumentKey={quote?.instrumentKey} />

      <InstrumentNewsSection
        title={`${symbol} news`}
        description="Browse recent indexed coverage for this stock."
        articles={news.articles}
        loading={news.loading}
        error={news.error}
        collectionStatus={news.collectionStatus}
        emptyMessage={news.coverageStatus === 'outside_universe' ? outsideNewsUniverseMessage : `No indexed articles are available for ${symbol} yet.`}
      />
      {news.sector && (
        <InstrumentNewsSection
          title={`${news.sector.label} sector news`}
          description={`Industry coverage relevant to ${symbol}.`}
          articles={sectorNews.articles}
          loading={sectorNews.loading}
          error={sectorNews.error}
          emptyMessage={`No indexed articles about the ${news.sector.label} sector yet.`}
          showAll={false}
        />
      )}
    </>
  )
}

function StockPage({ symbol, exchange, searchParams, locationState }) {
  const market = useMarketData()
  const { quote, currentQuote, updatedAt, live, loading, error } = useStockQuote(symbol, exchange, market)
  const [timeframe, setTimeframe] = useState('3M')
  const forecastSelected = searchParams.get('view') === 'forecast'

  return (
    <div className="min-w-0 space-y-6">
      <Link to="/overview" className="inline-flex items-center gap-2 text-xs font-bold text-ink/65 hover:text-cobalt">
        <ArrowLeft size={16} aria-hidden="true" />Market overview
      </Link>
      <StockQuoteHeader symbol={symbol} exchange={exchange} name={locationState?.name} quote={quote} updatedAt={updatedAt} live={live} loading={loading}
        action={<TradeButtons symbol={symbol} exchange={exchange} />}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 px-4 py-3 sm:px-7">
          <nav className="inline-flex max-w-full gap-1 rounded-full bg-mist p-1" aria-label="Stock views">
            {views.map(({ id, label, icon: Icon }) => {
              const isForecast = id === 'forecast'
              const active = isForecast === forecastSelected
              const params = new URLSearchParams(searchParams)
              if (isForecast) params.set('view', 'forecast')
              else params.delete('view')
              return (
                <Link key={id} to={{ search: params.toString() }} state={locationState} preventScrollReset
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold sm:min-h-10 sm:px-5 sm:text-sm ${active ? 'bg-cobalt text-white shadow-sm' : 'text-ink/65 hover:bg-white hover:text-cobalt'}`}>
                  <Icon size={16} aria-hidden="true" />{label}
                </Link>
              )
            })}
          </nav>
          {forecastSelected && <Link to="/recommendations" className="text-xs font-bold text-cobalt hover:underline">All-stock scorecard</Link>}
        </div>
      </StockQuoteHeader>
      {error && !quote && <p role="status" className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">{error}</p>}
      {forecastSelected ? (
        <Suspense fallback={<div role="status" className="surface p-5 text-sm text-ink/65">Loading forecast…</div>}>
          <StockForecastSection symbol={symbol} exchange={exchange} instrumentKey={quote?.instrumentKey} quoteLoading={loading} currentQuote={currentQuote} />
        </Suspense>
      ) : <DetailsSection symbol={symbol} exchange={exchange} quote={quote} live={live} timeframe={timeframe} setTimeframe={setTimeframe} />}
    </div>
  )
}

export default function StockDetailPage() {
  const { symbol: routeSymbol } = useParams()
  const symbol = routeSymbol?.toUpperCase() || ''
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const exchange = searchParams.get('exchange')?.toUpperCase() === 'BSE' ? 'BSE' : 'NSE'
  return <StockPage key={`${exchange}:${symbol}`} symbol={symbol} exchange={exchange} searchParams={searchParams} locationState={location.state} />
}
