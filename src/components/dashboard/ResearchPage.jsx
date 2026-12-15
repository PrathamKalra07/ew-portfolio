import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Clock, Inbox } from 'lucide-react'
import { useMarketData } from '../../contexts/MarketDataContext'
import { useModelEvidence, usePredictionsList, useStockPrediction, useTrackedPredictionSymbols } from '../../hooks/usePredictions'
import DataSourceIndicator from '../DataSourceIndicator'
import ForecastDetailPanel from '../forecast/ForecastDetailPanel'
import ModelEvidenceStrip from '../forecast/ModelEvidenceStrip'
import { CandleChart, LineChart } from './Charts'
import TradeButtons from './TradeButtons'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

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
  const market = useMarketData()
  const [searchParams, setSearchParams] = useSearchParams()
  const [filterText, setFilterText] = useState('')
  const evidence = useModelEvidence()
  const tracked = useTrackedPredictionSymbols()
  const universe = usePredictionsList({
    symbols: tracked.symbols,
    symbolsKey: tracked.symbols.join(','),
    limit: 100,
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
  const forecast = stock.data?.latest || listMatch
  const liveQuote = selectedSymbol ? market.getQuote(selectedSymbol) : null
  const latestPrice = liveQuote?.price ?? forecast?.close ?? null

  const historyChart = useMemo(() => parseHistoryRows(stock.data?.history), [stock.data?.history])
  const liveOutcomes = useMemo(
    () => (stock.data?.outcomes || []).filter((row) => row.source === 'live'),
    [stock.data?.outcomes],
  )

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
        <h1 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-5xl">What could this stock do this week?</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-ink/45">
          Pick any stock from your portfolio or watchlist to see its 5-day swing forecast, likely price range, and how confident the model is.
        </p>
      </section>

      {universe.error && (
        <div className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">
          {universe.error}
        </div>
      )}

      <section className="surface p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="eyebrow">Choose an instrument</p>
            <h2 className="mt-2 text-lg font-black">
              {selectedSymbol || 'Loading universe…'}
              {forecast?.asOfDate && <span className="ml-2 text-xs font-semibold text-ink/35">· Panel {forecast.asOfDate}</span>}
            </h2>
            <p className="mt-1 text-xs text-ink/40">Magnitude only · {universe.predictions.length} portfolio &amp; watchlist stocks</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              value={filterText}
              onChange={(event) => setFilterText(event.target.value)}
              placeholder="Filter symbol..."
              aria-label="Filter forecast symbols"
              className="field w-full sm:w-40"
            />
            <select
              id="forecast-symbol"
              aria-label="Instrument"
              value={selectedSymbol}
              onChange={(event) => handleSymbolChange(event.target.value)}
              disabled={universe.loading && !universe.predictions.length}
              className="field min-w-60 font-bold sm:min-w-72"
            >
              {!filteredOptions.length && selectedSymbol && (
                <option value={selectedSymbol}>{selectedSymbol}</option>
              )}
              {filteredOptions.map((item) => (
                <option key={item.symbol} value={item.symbol}>
                  {item.symbol} · {item.predictedVolPct != null ? `${item.predictedVolPct.toFixed(1)}% vol` : '—'} · T{item.universeTier}
                </option>
              ))}
            </select>
            {selectedSymbol && (
              <Link
                to={`/stocks/${encodeURIComponent(selectedSymbol)}?exchange=NSE`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-ink/10 bg-white px-4 text-[10px] font-black text-ink/70 hover:border-cobalt/25 hover:text-cobalt"
              >
                Stock page →
              </Link>
            )}
          </div>
        </div>
      </section>

      {stock.error && (
        <div className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">
          {stock.error}
        </div>
      )}

      {stock.loading && !forecast ? (
        <div className="h-96 animate-pulse rounded-[1.75rem] bg-mist/70" />
      ) : forecast ? (
        <div className="space-y-4"><TradeButtons key={selectedSymbol} symbol={selectedSymbol} /><ForecastDetailPanel forecast={forecast} price={latestPrice} /></div>
      ) : null}

      <section>
        <div className="mb-4">
          <p className="eyebrow">Model accountability</p>
          <h2 className="mt-2 text-2xl font-black tracking-[-.035em]">Live out-of-sample evidence</h2>
          <p className="mt-2 text-xs leading-5 text-ink/40">
            Showing live-scored accuracy only (backtest rows are excluded so validation is never flattered by training dates).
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
              <h2 className="text-lg font-black">Forecast history</h2>
              <DataSourceIndicator source="model" />
            </div>
            <p className="mt-1 text-xs text-ink/40">
              {historyChart.mode === 'candles'
                ? `Historical OHLCV for ${selectedSymbol}`
                : historyChart.mode === 'vol'
                  ? `Predicted swing size over time for ${selectedSymbol} - going up means more turbulence was forecast`
                  : historyChart.mode === 'close'
                    ? `Trailing close prices for ${selectedSymbol}`
                    : `Historical series for ${selectedSymbol}`}
              {latestPrice != null ? ` · Latest ${money.format(latestPrice)}` : ''}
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
            <h2 className="mt-2 text-lg font-black">Did past forecasts come true?</h2>
            <p className="mt-1 text-xs leading-5 text-ink/40">
              After each 5-day window ends, we check if the actual price swing landed inside the predicted range.<br />
              <strong className="text-emerald-700">Inside 80%</strong> = the model's range was correct. <strong className="text-coral">Outside</strong> = it missed.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-mist px-3 py-1.5 text-[9px] font-black text-ink/45">
            {liveOutcomes.length} live outcome{liveOutcomes.length === 1 ? '' : 's'}
          </span>
        </div>

        {stock.loading ? (
          <div className="space-y-3 p-5">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-mist/60" />)}</div>
        ) : liveOutcomes.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-cream/70 text-[10px] uppercase text-ink/40">
                <tr>
                  <th className="px-6 py-3.5 text-left">Date</th>
                  <th className="px-4 py-3.5 text-right">Predicted swing</th>
                  <th className="px-4 py-3.5 text-right">Actual swing</th>
                  <th className="px-4 py-3.5 text-right">Miss by</th>
                  <th className="px-6 py-3.5 text-center">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[.06] tabular-nums">
                {liveOutcomes.map((row) => {
                  const predMove = row.predictedVolPct != null ? (row.predictedVolPct / 100) * Math.sqrt(5 / 252) * 100 : null
                  const realMove = row.realisedVolPct != null ? (row.realisedVolPct / 100) * Math.sqrt(5 / 252) * 100 : null
                  return (
                    <tr key={row.asOfDate}>
                      <td className="px-6 py-3.5 font-bold">{row.asOfDate}</td>
                      <td className="px-4 py-3.5 text-right font-bold">
                        {predMove != null ? `±${predMove.toFixed(1)}%` : '-'}
                        <p className="text-[9px] font-semibold text-ink/35">{row.predictedVolPct != null ? `(${row.predictedVolPct.toFixed(1)}% ann.)` : ''}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-black text-cobalt">
                        {realMove != null ? `±${realMove.toFixed(1)}%` : '-'}
                        <p className="text-[9px] font-semibold text-cobalt/50">{row.realisedVolPct != null ? `(${row.realisedVolPct.toFixed(1)}% ann.)` : ''}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right text-ink/70">{row.absErrorPct != null ? `${row.absErrorPct.toFixed(1)}%` : '—'}</td>
                      <td className="px-6 py-3.5 text-center">
                        <span className={`inline-block rounded-full px-2.5 py-1 text-[9px] font-black uppercase ${row.in80 ? 'bg-emerald-50 text-emerald-700' : 'bg-coral/10 text-coral'}`}>
                          {row.in80 ? '✓ On target' : '✗ Missed'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center">
            <Clock className="mx-auto h-7 w-7 text-ink/25" />
            <p className="mt-3 text-sm font-black text-ink/40">No outcomes recorded for {selectedSymbol || 'this symbol'} yet</p>
            <p className="mt-1 text-xs text-ink/30">Results appear here after a forecast's 5-day window has passed. This builds up over time.</p>
          </div>
        )}
      </section>
    </div>
  )
}
