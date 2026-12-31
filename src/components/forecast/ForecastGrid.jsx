import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePredictionsList, useTrackedPredictionSymbols } from '../../hooks/usePredictions'
import ForecastCard from './ForecastCard'

const PAGE_SIZE = 8
const cardGrid = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'
const sortOptions = {
  'vol-high': { label: 'Highest volatility', value: (forecast) => forecast.predictedVolPct, sign: -1 },
  'vol-low': { label: 'Lowest volatility', value: (forecast) => forecast.predictedVolPct, sign: 1 },
  'direction-higher': {
    label: 'Highest chance of closing higher',
    value: ({ direction }) => direction?.status === 'available' ? direction.upPct : null,
    sign: -1,
  },
  'direction-lower': {
    label: 'Highest chance of closing flat or lower',
    value: ({ direction }) => direction?.status === 'available' ? direction.flatOrLowerPct : null,
    sign: -1,
  },
}

function directionGroup(direction) {
  if (direction?.status !== 'available') return 'missing'
  const higher = Number(direction.upPct.toFixed(1))
  if (higher === 50) return 'even'
  return higher > 50 ? 'higher' : 'lower'
}

export function selectForecasts(predictions, { tier, regime, direction, order, query = '' }) {
  const sort = sortOptions[order]
  const symbolQuery = query.trim().toUpperCase()
  return predictions.filter((forecast) => (
    (!symbolQuery || forecast.symbol.includes(symbolQuery))
    && (!tier || String(forecast.universeTier) === tier)
    && (!regime || forecast.regime === regime)
    && (!direction || directionGroup(forecast.direction) === direction)
  )).sort((a, b) => {
    const aValue = sort.value(a)
    const bValue = sort.value(b)
    if (aValue == null || bValue == null) {
      return Number(aValue == null) - Number(bValue == null) || a.symbol.localeCompare(b.symbol)
    }
    return sort.sign * (aValue - bValue) || a.symbol.localeCompare(b.symbol)
  })
}

function ForecastSelect({ label, value, onChange, children }) {
  return (
    <label className="min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-ink/70">{label}</span>
      <select className="field h-10 w-full rounded-xl text-xs font-semibold" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}

export default function ForecastGrid({ watchlist, health, allStocks = false }) {
  const [filters, setFilters] = useState({ order: 'vol-high', tier: '', regime: '', direction: '', query: '' })
  const [page, setPage] = useState(1)

  const tracked = useTrackedPredictionSymbols(!allStocks)
  const trackedSymbols = useMemo(() => {
    const merged = new Set(tracked.symbols)
    for (const item of watchlist?.items || []) {
      const sym = String(item.symbol || '').trim().toUpperCase().replace(/-EQ$/, '')
      if (sym) merged.add(sym)
    }
    return [...merged]
  }, [tracked.symbols, watchlist?.items])

  const symbolsKey = trackedSymbols.join(',')

  const { asOfDate, predictions, notFound, loading, error, reload } = usePredictionsList({
    symbols: allStocks ? undefined : trackedSymbols,
    symbolsKey,
    enabled: allStocks || (!tracked.loading && trackedSymbols.length > 0),
  })

  const isLoading = tracked.loading || loading
  const filtered = useMemo(() => selectForecasts(predictions, filters), [predictions, filters])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const panelDate = asOfDate || health?.latestPanelDate
  const hasFilters = Boolean(filters.regime || filters.direction || filters.tier || filters.query.trim())

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }))
    setPage(1)
  }

  function clearFilters() {
    setFilters((current) => ({ ...current, tier: '', regime: '', direction: '', query: '' }))
    setPage(1)
  }

  return (
    <section>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-2xl font-black tracking-[-.035em]">{allStocks ? 'Compare forecasts' : 'Five-session forecasts'}</h2>
          {!allStocks && <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">
            See how much your portfolio and watchlist stocks might move and the chance each closes higher after five trading sessions.
          </p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {panelDate && (
            <span className="rounded-full border border-ink/10 bg-white px-3 py-2 text-[10px] font-bold text-ink/55">
              Latest candles {panelDate}
            </span>
          )}
          {!allStocks && <Link
            to="/recommendations"
            className="rounded-full border border-cobalt/20 bg-lavender/45 px-3 py-2 text-[10px] font-black text-cobalt transition hover:bg-lavender"
          >
            Forecast explorer →
          </Link>}
        </div>
      </div>

      <div className="surface mt-4 p-4">
        <div className={`grid gap-3 sm:grid-cols-2 ${allStocks ? 'xl:grid-cols-5' : 'xl:grid-cols-[1.35fr_1fr_1.2fr_1fr]'}`}>
          {allStocks && (
            <label className="min-w-0">
              <span className="mb-1.5 block text-xs font-semibold text-ink/70">Find a stock symbol</span>
              <input type="search" className="field h-10 w-full rounded-xl text-xs" value={filters.query}
                placeholder="e.g. SBIN" onChange={(event) => updateFilter('query', event.target.value)} />
            </label>
          )}
          <ForecastSelect label="Sort by" value={filters.order} onChange={(value) => updateFilter('order', value)}>
            {Object.entries(sortOptions).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
          </ForecastSelect>
          <ForecastSelect label="Volatility" value={filters.regime} onChange={(value) => updateFilter('regime', value)}>
            <option value="">All levels</option>
            <option value="Calm">Calm</option>
            <option value="Moderate">Moderate</option>
            <option value="Elevated">Elevated</option>
            <option value="High">High</option>
          </ForecastSelect>
          <ForecastSelect label="Direction" value={filters.direction} onChange={(value) => updateFilter('direction', value)}>
            <option value="">All directions</option>
            <option value="higher">Higher more likely</option>
            <option value="lower">Flat or lower more likely</option>
            <option value="even">Even odds</option>
            <option value="missing">No direction forecast</option>
          </ForecastSelect>
          <ForecastSelect label="Coverage" value={filters.tier} onChange={(value) => updateFilter('tier', value)}>
            <option value="">All tiers</option>
            <option value="1">Tier 1 · Reference set</option>
            <option value="2">Tier 2 · Outside reference set</option>
          </ForecastSelect>
        </div>

        {!isLoading && predictions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p aria-live="polite" className="text-xs text-ink/65">{filtered.length} of {predictions.length} forecasts</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="text-xs font-semibold text-cobalt hover:underline">
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">
          <span>{error}</span>
          <button type="button" onClick={reload} className="text-[10px] font-black underline">Retry</button>
        </div>
      )}

      {notFound.length > 0 && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[11px] font-semibold text-amber-800">
          Forecast unavailable for {notFound.join(', ')}
        </p>
      )}

      {isLoading ? (
        <div className={`mt-5 ${cardGrid}`}>
          {[1, 2, 3, 4].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl bg-mist/70" />)}
        </div>
      ) : !allStocks && !trackedSymbols.length ? (
        <div className="mt-5 surface p-8 text-center">
          <p className="text-sm font-bold">No portfolio or watchlist instruments yet</p>
          <p className="mt-1 text-xs text-ink/65">Add stocks to a watchlist or connect your Upstox portfolio to see forecasts here.</p>
        </div>
      ) : !visible.length ? (
        <div className="mt-5 surface p-8 text-center">
          <p className="text-sm font-bold">{hasFilters && predictions.length ? 'No stocks match these filters' : 'No forecasts available'}</p>
        </div>
      ) : (
        <>
          <div className={`ai-surface mt-5 rounded-[1.75rem] p-4 sm:p-5 ${cardGrid}`}>
            {visible.map((forecast) => (
              <ForecastCard key={forecast.symbol} forecast={forecast} showTrade={!allStocks} />
            ))}
          </div>

          {pageCount > 1 && (
            <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-xl border border-ink/[.07] bg-white px-4 py-3 sm:flex-row">
              <p className="text-[10px] font-semibold text-ink/40">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} stocks
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-ink/10 px-3 py-2 text-[10px] font-black text-ink/55 disabled:opacity-30"
                >
                  Previous
                </button>
                <span className="min-w-20 text-center text-[10px] font-bold text-ink/45">
                  Page {currentPage} / {pageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === pageCount}
                  className="rounded-lg border border-ink/10 px-3 py-2 text-[10px] font-black text-ink/55 disabled:opacity-30"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
