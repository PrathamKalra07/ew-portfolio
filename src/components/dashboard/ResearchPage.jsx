import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Clock, Inbox } from 'lucide-react'
import { useModelEvidence, usePredictionsList, useStockPrediction, useTrackedPredictionSymbols } from '../../hooks/usePredictions'
import { useNewsFeed } from '../../hooks/useNewsFeed'
import DataSourceIndicator from '../DataSourceIndicator'
import ForecastDetailPanel from '../forecast/ForecastDetailPanel'
import ForecastQuoteHeader from '../forecast/ForecastQuoteHeader'
import InstrumentNewsSection from '../news/InstrumentNewsSection'
import { normalizePrediction } from '../../lib/predictionsApi'
import ModelEvidenceStrip from '../forecast/ModelEvidenceStrip'
import { CandleChart, LineChart } from './Charts'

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

  const stock = useStockPrediction(selectedSymbol)
  const listMatch = useMemo(
    () => universe.predictions.find((item) => item.symbol === selectedSymbol) || null,
    [universe.predictions, selectedSymbol],
  )
  const forecast = stock.data?.latest?.symbol === selectedSymbol ? stock.data.latest : listMatch
  const news = useNewsFeed({ scope: 'stock', instrumentKey: forecast?.instrumentKey, limit: 6 })

  const historyChart = useMemo(() => parseHistoryRows(stock.data?.history), [stock.data?.history])
  const liveOutcomes = useMemo(
    () => (stock.data?.outcomes || []).filter((row) => row.source === 'live'),
    [stock.data?.outcomes],
  )

  const outcomeByDate = new Map(liveOutcomes.map((row) => [row.asOfDate, row]))
  const recordedForecasts = (stock.data?.history || []).map(normalizePrediction).filter(Boolean)
  const outcomeForecasts = recordedForecasts.length ? recordedForecasts : forecast ? [forecast] : []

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
        {selectedSymbol && <ForecastQuoteHeader key={selectedSymbol} symbol={selectedSymbol} />}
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

      <section>
        <div className="mb-4">
          <p className="eyebrow">Model accountability</p>
          <h2 className="mt-2 text-2xl font-black tracking-[-.035em]">Live volatility accuracy</h2>
          <p className="mt-2 text-xs leading-5 text-ink/40">
            Live accuracy is shown for the latest model with scored forecasts.
          </p>
        </div>
        <ModelEvidenceStrip
          accuracy={evidence.accuracy}
          health={evidence.health}
          loading={evidence.loading}
          error={evidence.error}
        />
      </section>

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
          <span className="text-[10px] font-bold text-ink/40">{stock.data?.history?.length || 0} sessions</span>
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
            <h2 className="mt-2 text-lg font-black">How did past volatility forecasts perform?</h2>
            <p className="mt-1 text-xs leading-5 text-ink/40">
              After five NSE trading sessions, we compare actual volatility with the forecast's 80% range.
              Volatility measures the size of price fluctuations over the window.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-mist px-3 py-1.5 text-[9px] font-black text-ink/45">
            {liveOutcomes.length} live outcome{liveOutcomes.length === 1 ? '' : 's'}
          </span>
        </div>

        {stock.loading ? (
          <div className="space-y-3 p-5">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-mist/60" />)}</div>
        ) : outcomeForecasts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead className="bg-cream/70 text-[10px] uppercase text-ink/40">
                <tr>
                  <th className="px-6 py-3.5 text-left">Forecast date</th>
                  <th className="px-4 py-3.5 text-right">80% volatility range</th>
                  <th className="px-4 py-3.5 text-right">Actual volatility</th>
                  <th className="px-4 py-3.5 text-left">Window ended</th>
                  <th className="px-6 py-3.5 text-left">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[.06] tabular-nums">
                {outcomeForecasts.map((prediction) => {
                  const { asOfDate, band80 } = prediction
                  const outcome = outcomeByDate.get(asOfDate)
                  const badge = outcome?.in80 === true
                    ? { label: 'Inside range', tone: 'bg-emerald-50 text-emerald-700' }
                    : outcome?.in80 === false
                      ? { label: 'Outside range', tone: 'bg-coral/10 text-coral' }
                      : { label: 'Awaiting result', tone: 'bg-mist text-ink/60' }
                  return (
                    <tr key={asOfDate}>
                      <td className="px-6 py-3.5 font-bold">{asOfDate}</td>
                      <td className="px-4 py-3.5 text-right">
                        {band80 ? `${band80.lowPct.toFixed(1)}?${band80.highPct.toFixed(1)}%` : '?'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold">
                        {outcome?.realisedVolPct != null ? `${outcome.realisedVolPct.toFixed(1)}%` : '?'}
                      </td>
                      <td className="px-4 py-3.5">{outcome?.targetDate || '?'}</td>
                      <td className="px-6 py-3.5">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${badge.tone}`}>
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="px-6 py-3 text-xs text-ink/50">Volatility figures are annualized.</p>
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
