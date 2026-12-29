import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Clock, Inbox } from 'lucide-react'
import { useModelEvidence, usePredictionsList, useStockPrediction, useTrackedPredictionSymbols } from '../../hooks/usePredictions'
import { useNewsFeed } from '../../hooks/useNewsFeed'
import { forecastProgress, useForecastProgress, withRecordedCloses } from '../../hooks/useForecastProgress'
import DataSourceIndicator from '../DataSourceIndicator'
import ForecastDetailPanel from '../forecast/ForecastDetailPanel'
import ForecastQuoteHeader from '../forecast/ForecastQuoteHeader'
import InstrumentNewsSection from '../news/InstrumentNewsSection'
import { normalizePrediction } from '../../lib/predictionsApi'
import ModelEvidenceStrip from '../forecast/ModelEvidenceStrip'
import { CandleChart, LineChart } from './Charts'

const directionReturn = new Intl.NumberFormat('en-IN', {
  style: 'percent', maximumFractionDigits: 2, signDisplay: 'exceptZero',
})

function ResultBadge({ match, children }) {
  const tone = match ? 'bg-emerald-50 text-emerald-700' : 'bg-coral/10 text-coral'
  return <span className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-bold ${tone}`}>{children}</span>
}

const trackingTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', second: '2-digit',
})

function VolatilityGap({ value, band }) {
  if (value == null || !band) return null
  const below = band.lowPct - value
  const above = value - band.highPct
  if (below <= 0 && above <= 0) return null
  const gap = Math.max(below, above)
  return <div className="mt-1 text-xs text-ink/65">{gap < 0.05 ? '<0.1' : gap.toFixed(1)} pp {below > 0 ? 'below range' : 'above range'}</div>
}

function VolatilityResult({ prediction, outcome, preview }) {
  const recorded = typeof outcome?.in80 === 'boolean'
  const value = recorded ? outcome.realisedVolPct : preview?.volatility
  const inRange = recorded ? outcome.in80 : preview?.inRange
  const completed = recorded || Boolean(preview?.targetDate && !preview.intraday)
  const median = recorded ? outcome.predictedVolPct ?? prediction.medianPct : prediction.medianPct
  const absoluteError = recorded && outcome.absErrorPct != null
    ? outcome.absErrorPct
    : Number.isFinite(value) && Number.isFinite(median) ? Math.abs(value - median) : null

  if (typeof inRange !== 'boolean') {
    let status = 'Awaiting prices'
    if (Number.isFinite(value)) status = 'Forecast range unavailable'
    else if (preview?.unavailable || completed) status = 'Price data incomplete'
    else if (preview) status = 'Needs two returns'
    return <span className="text-xs text-ink/65">{status}</span>
  }

  const result = completed
    ? (inRange ? 'PASS' : 'FAIL')
    : (inRange ? 'Inside range so far' : 'Outside range so far')
  return (
    <>
      <ResultBadge match={inRange}>
        {Number.isFinite(value) && `${value.toFixed(1)}% | `}{result}
      </ResultBadge>
      {completed && (
        <div className="mt-1 text-xs text-ink/65">
          {recorded ? 'Recorded result' : 'From five closes, pending verification'}
        </div>
      )}
      {completed && absoluteError != null && (
        <div className="mt-1 text-xs text-ink/65">
          Absolute error <strong>{absoluteError.toFixed(1)} pp</strong>
          {Number.isFinite(median) && ` vs. ${median.toFixed(1)}% forecast median`}
        </div>
      )}
      <VolatilityGap value={value} band={prediction.band80} />
    </>
  )
}

function toPct(value, explicitPct) {
  if (Number.isFinite(Number(explicitPct))) return Number(explicitPct)
  if (Number.isFinite(Number(value))) return Number(value) * 100
  return null
}

function parseHistoryRows(history) {
  if (!Array.isArray(history) || !history.length) return { mode: 'empty', rows: [], candles: [], values: [] }
  // API returns newest first; reverse to plot chronologically left-to-right.
  const chronological = [...history].reverse()
  const hasOhlc = chronological.every((row) => (
    Number.isFinite(Number(row.open)) &&
    Number.isFinite(Number(row.high)) &&
    Number.isFinite(Number(row.low)) &&
    Number.isFinite(Number(row.close))
  ))

  if (hasOhlc) {
    const candles = chronological.map((row) => ({
      time: new Date(row.as_of_date || row.date || row.panel_date || row.timestamp),
      open: Number(row.open),
      high: Number(row.high),
      low: Number(row.low),
      close: Number(row.close),
      volume: Number(row.volume) || 0,
    })).filter((c) => !Number.isNaN(c.time.getTime()))
    if (candles.length) return { mode: 'candles', rows: chronological, candles, values: [] }
  }

  const volSeries = chronological
    .map((row) => toPct(row.predicted_vol ?? row.realised_vol ?? row.current_vol, row.predicted_vol_pct ?? row.current_vol_pct))
    .filter((v) => v !== null)

  const closeSeries = chronological
    .map((row) => (Number.isFinite(Number(row.close)) ? Number(row.close) : null))
    .filter((v) => v !== null)

  return {
    mode: volSeries.length ? 'vol' : closeSeries.length ? 'close' : 'empty',
    rows: chronological,
    candles: [],
    values: volSeries.length ? volSeries : closeSeries,
  }
}

export default function ResearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [filterText, setFilterText] = useState('')
  const [quote, setQuote] = useState(null)
  const evidence = useModelEvidence()
  const tracked = useTrackedPredictionSymbols()
  const universe = usePredictionsList({
    symbols: tracked.symbols,
    symbolsKey: tracked.symbols.join(','),
    order: 'desc',
    enabled: !tracked.loading && tracked.symbols.length > 0,
  })

  const requestedSymbol = (searchParams.get('symbol') || '').trim().toUpperCase()
  const selectedSymbol = requestedSymbol || universe.predictions[0]?.symbol || ''

  useEffect(() => {
    if (!requestedSymbol && universe.predictions[0]?.symbol) {
      setSearchParams({ symbol: universe.predictions[0].symbol }, { replace: true })
    }
  }, [requestedSymbol, universe.predictions, setSearchParams])

  const filteredOptions = useMemo(() => {
    const needle = filterText.trim().toUpperCase()
    if (!needle) return universe.predictions
    return universe.predictions.filter((item) => item.symbol.includes(needle))
  }, [universe.predictions, filterText])

  const stock = useStockPrediction(selectedSymbol, 5 * 60_000)
  const stockData = stock.data?.symbol === selectedSymbol ? stock.data : null
  const listMatch = useMemo(
    () => universe.predictions.find((item) => item.symbol === selectedSymbol) || null,
    [universe.predictions, selectedSymbol],
  )
  const forecast = stockData?.latest || listMatch
  const news = useNewsFeed({ scope: 'stock', instrumentKey: forecast?.instrumentKey, limit: 6 })

  const historyChart = useMemo(() => parseHistoryRows(stockData?.history), [stockData?.history])
  const liveOutcomes = useMemo(
    () => (stockData?.outcomes || []).filter((row) => row.source === 'live'),
    [stockData?.outcomes],
  )

  const outcomeByDate = new Map(liveOutcomes.map((row) => [row.asOfDate, row]))
  const recordedForecasts = (stockData?.history || []).map(normalizePrediction).filter(Boolean)
    .map((row) => row.asOfDate === forecast?.asOfDate ? forecast : row)
  const outcomeForecasts = recordedForecasts.length ? recordedForecasts : forecast ? [forecast] : []
  const pendingDates = outcomeForecasts.filter(({ asOfDate, direction }) => (
    !outcomeByDate.has(asOfDate) || (direction.status === 'available' && !direction.outcomeStatus)
    || direction.outcomeStatus === 'pending'
  )).map(({ asOfDate }) => asOfDate).filter(Boolean).sort()
  const progress = useForecastProgress(selectedSymbol, pendingDates[0])
  const currentQuote = quote?.symbol === selectedSymbol ? quote : null
  const progressData = withRecordedCloses(progress.data, outcomeForecasts)

  function handleSymbolChange(nextSymbol) {
    const clean = String(nextSymbol || '').trim().toUpperCase()
    if (clean) setSearchParams({ symbol: clean })
  }

  return (
    <div className="space-y-7">
      <section>
        <div className="flex flex-wrap items-center gap-3">
          <p className="eyebrow">Forecast detail</p>
          <DataSourceIndicator source="model" />
        </div>
        <h1 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-5xl">Stock forecasts</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-ink/45">
          Choose a stock to see its five-session volatility estimate and the probability it closes higher.
        </p>
      </section>

      <ModelEvidenceStrip accuracy={evidence.accuracy} loading={evidence.loading} error={evidence.error} reload={evidence.reload} />

      {universe.error && (
        <div className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">
          {universe.error}
        </div>
      )}

      <section className="surface overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 px-4 py-4 sm:px-5">
          <div className="grid min-w-0 flex-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
            <label className="min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink/65">Find a symbol</span>
              <input
                value={filterText}
                onChange={(event) => setFilterText(event.target.value)}
                placeholder="e.g. ADANIGREEN"
                className="field h-10 w-full text-sm sm:w-40"
              />
            </label>
            <label className="min-w-0">
              <span className="mb-1 block text-xs font-semibold text-ink/65">Instrument</span>
              <select
                id="forecast-symbol"
                value={selectedSymbol}
                onChange={(event) => handleSymbolChange(event.target.value)}
                disabled={!filteredOptions.length && !selectedSymbol}
                className="field h-10 w-full text-sm font-bold sm:min-w-52"
              >
                {!selectedSymbol && <option value="">{universe.loading || tracked.loading ? 'Loading stocks…' : 'No tracked stocks'}</option>}
                {selectedSymbol && !filteredOptions.some((item) => item.symbol === selectedSymbol) && (
                  <option value={selectedSymbol}>{selectedSymbol}</option>
                )}
                {filteredOptions.map((item) => <option key={item.symbol} value={item.symbol}>{item.symbol}</option>)}
              </select>
            </label>
          </div>
          {selectedSymbol && (
            <Link
              to={`/stocks/${encodeURIComponent(selectedSymbol)}?exchange=NSE`}
              className="inline-flex h-10 items-center rounded-xl border border-ink/10 bg-white px-3 text-xs font-semibold text-ink/75 hover:border-cobalt/25 hover:text-cobalt"
            >
              Stock page →
            </Link>
          )}
        </div>
        {selectedSymbol && <ForecastQuoteHeader key={selectedSymbol} symbol={selectedSymbol} onQuote={setQuote} />}
      </section>

      {stock.error && (
        <div className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">
          {stock.error}
        </div>
      )}

      {stock.loading && !forecast ? (
        <div className="h-96 animate-pulse rounded-[1.75rem] bg-mist/70" />
      ) : forecast ? (
        <ForecastDetailPanel forecast={forecast} />
      ) : null}

      {forecast?.instrumentKey && (
        <InstrumentNewsSection
          title={`Recent ${selectedSymbol} news`}
          description="Browse indexed coverage. The direction card lists the articles used in the forecast."
          articles={news.articles}
          loading={news.loading}
          error={news.error}
          emptyMessage="No recent indexed articles are available for this stock."
        />
      )}

      <section className="surface overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink/[.07] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-black">{historyChart.mode === 'vol' ? 'Volatility forecast history' : 'Stock history'}</h2>
              <DataSourceIndicator source="model" />
            </div>
            <p className="mt-1 text-xs text-ink/40">
              {historyChart.mode === 'candles'
                ? `Historical OHLCV for ${selectedSymbol}`
                : historyChart.mode === 'vol'
                  ? `Median annualized volatility forecasts for ${selectedSymbol}`
                  : historyChart.mode === 'close'
                    ? `Trailing close prices for ${selectedSymbol}`
                    : `Historical series for ${selectedSymbol}`}
            </p>
          </div>
          <span className="text-[10px] font-bold text-ink/40">{stockData?.history?.length || 0} sessions</span>
        </div>

        <div className="p-4 sm:p-6">
          {stock.loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-mist/60" />
          ) : historyChart.mode === 'candles' ? (
            <div className="overflow-x-auto">
              <div className="min-w-[720px]"><CandleChart candles={historyChart.candles} /></div>
            </div>
          ) : historyChart.values.length > 1 ? (
            <div className="space-y-3">
              {historyChart.values.length < 10 && (
                <div className="rounded-xl border border-ink/[.07] bg-amber-50 px-4 py-3 text-[11px] font-semibold leading-5 text-amber-800">
                  <strong>Only {historyChart.values.length} days of data so far.</strong> This chart will become more useful as more sessions are recorded.
                  {historyChart.mode === 'vol' && (
                    <> A <span className="font-black text-coral">rising red line</span> means the model predicted increasing turbulence; a falling line means it predicted calm.</>
                  )}
                </div>
              )}
              <div className="h-56">
                <LineChart
                  values={historyChart.values}
                  positive={(historyChart.values.at(-1) ?? 0) <= (historyChart.values[0] ?? 0)}
                  label={`${selectedSymbol} forecast history`}
                />
              </div>
            </div>
          ) : (
            <div className="grid h-44 place-items-center space-y-2 text-center">
              <div>
                <Inbox className="mx-auto h-7 w-7 text-ink/25" />
                <p className="mt-2 text-sm font-black text-ink/40">No history yet for {selectedSymbol || 'this stock'}</p>
                <p className="mt-1 text-xs text-ink/30">History builds up day by day after market close. Check back tomorrow.</p>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink/[.07] px-5 py-5 sm:px-6">
          <div>
            <p className="eyebrow">Model track record</p>
            <h2 className="mt-2 text-lg font-black">Forecast progress and results</h2>
            <p className="mt-1 text-xs leading-5 text-ink/40">
              Track volatility and price direction during the five-session window. Final results appear after the closing data is verified.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-mist px-3 py-1.5 text-[9px] font-black text-ink/45">
            {liveOutcomes.length} recorded outcome{liveOutcomes.length === 1 ? '' : 's'}
          </span>
        </div>

        {stock.loading ? (
          <div className="space-y-3 p-5">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-mist/60" />)}</div>
        ) : outcomeForecasts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-cream/70 text-[10px] uppercase text-ink/40">
                <tr>
                  <th className="px-6 py-3.5 text-left">Forecast date</th>
                  <th className="px-4 py-3.5 text-right">80% volatility range</th>
                  <th className="px-4 py-3.5 text-left">Volatility result</th>
                  <th className="px-4 py-3.5 text-left">Window progress</th>
                  <th className="px-6 py-3.5 text-left">Direction forecast and result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[.06] tabular-nums">
                {outcomeForecasts.map((prediction) => {
                  const { asOfDate, band80, direction, horizonDays } = prediction
                  const outcome = outcomeByDate.get(asOfDate)
                  const preview = forecastProgress(prediction, progressData, currentQuote)
                  const match = direction.status === 'available' && preview?.change != null
                    ? (direction.upPct >= 50) === (preview.change > 0)
                    : null
                  const targetDate = outcome?.targetDate || direction.targetDate || preview?.targetDate
                  return (
                    <tr key={asOfDate}>
                      <td className="px-6 py-3.5 font-bold">{asOfDate}</td>
                      <td className="px-4 py-3.5 text-right">
                        {band80 ? `${band80.lowPct.toFixed(1)}% to ${band80.highPct.toFixed(1)}%` : 'Unavailable'}
                      </td>
                      <td className="px-4 py-3.5">
                        <VolatilityResult prediction={prediction} outcome={outcome} preview={preview} />
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {targetDate ? <time dateTime={targetDate}>{targetDate}</time> : (
                          preview ? `${preview.completed}/${horizonDays} sessions closed` : 'Awaiting session data'
                        )}
                        {!outcome && preview?.intraday && (
                          <div className="mt-1 font-semibold text-emerald-700">
                            Session {preview.completed + 1}/{horizonDays} in progress
                            <div className="mt-0.5 font-normal text-ink/65">
                              Quote at <time dateTime={preview.updatedAt.toISOString()}>{trackingTime.format(preview.updatedAt)} IST</time>
                            </div>
                          </div>
                        )}
                        {!outcome && !preview?.intraday && preview?.lastSession && (
                          <div className="mt-1 text-ink/65">Through {preview.lastSession} close</div>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        {direction.status === 'available' ? (
                          <>
                            <div className="mb-1 text-xs font-semibold">
                              {direction.upPct.toFixed(1)}% chance of closing higher
                            </div>
                            {direction.correct != null ? (
                              <ResultBadge match={direction.correct}>
                                {direction.correct ? 'Correct' : 'Incorrect'} | {direction.actualUp ? 'Closed higher' : 'Closed flat or lower'}
                              </ResultBadge>
                            ) : direction.outcomeStatus === 'unavailable' ? (
                              <span className="text-xs text-ink/65">Final direction data unavailable</span>
                            ) : match != null ? (
                              <ResultBadge match={match}>
                                {directionReturn.format(preview.change)} | {match ? 'Matches so far' : 'Opposite so far'}
                              </ResultBadge>
                            ) : <span className="text-xs text-ink/65">Awaiting direction result</span>}
                          </>
                        ) : (
                          <div className="text-xs text-ink/65">
                            {preview?.change != null && <div className="mb-1 font-semibold">{directionReturn.format(preview.change)} since reference close</div>}
                            No direction forecast available
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {progress.error && <p className="px-6 pt-3 text-xs text-ink/65">Market history could not be refreshed. Available forecast closes and quotes are shown.</p>}
            <p className="px-6 py-3 text-xs text-ink/65">
              Volatility is annualized and needs at least two daily returns. During trading, the latest quote stands in for today's close.
              {' '}Pass means actual volatility was inside the forecast range. The accuracy count uses verified, recorded results.
              Direction compares price with the forecast's reference close and calls for a higher close at probabilities of 50% or more.
            </p>
          </div>
        ) : (
          <div className="p-10 text-center">
            <Clock className="mx-auto h-7 w-7 text-ink/25" />
            <p className="mt-3 text-sm font-black text-ink/40">No recorded forecasts for {selectedSymbol || 'this stock'} yet</p>
            <p className="mt-1 text-xs text-ink/30">Results appear after five completed trading sessions with usable data.</p>
          </div>
        )}
      </section>
    </div>
  )
}
