import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePredictionsList, useTrackedPredictionSymbols } from '../../hooks/usePredictions'
import ForecastCard from './ForecastCard'

const PAGE_SIZE = 8

export default function ForecastGrid({ watchlist, health }) {
  const [order, setOrder] = useState('desc')
  const [tier, setTier] = useState('')
  const [page, setPage] = useState(1)

  const tracked = useTrackedPredictionSymbols()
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
    symbols: trackedSymbols,
    symbolsKey,
    tier,
    limit: 100,
    order,
    enabled: !tracked.loading && trackedSymbols.length > 0,
  })

  const isLoading = tracked.loading || loading
  const pageCount = Math.max(1, Math.ceil(predictions.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = predictions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const panelDate = asOfDate || health?.latestPanelDate

  function selectOrder(nextOrder) {
    setOrder(nextOrder)
    setPage(1)
  }

  function selectTier(nextTier) {
    setTier(nextTier)
    setPage(1)
  }

  return (
    <section>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Portfolio &amp; watchlist risk</p>
          <h2 className="mt-2 text-2xl font-black tracking-[-.035em]">Five-day volatility forecasts</h2>
          <p className="mt-2 max-w-2xl text-xs leading-5 text-ink/45">
            Showing forecasts for your portfolio holdings and watchlisted stocks. Open any stock&apos;s detail page for individual predictions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {panelDate && (
            <span className="rounded-full border border-ink/10 bg-white px-3 py-2 text-[10px] font-bold text-ink/55">
              Panel {panelDate} · ~19:30 IST
            </span>
          )}
          <Link
            to="/recommendations"
            className="rounded-full border border-cobalt/20 bg-lavender/45 px-3 py-2 text-[10px] font-black text-cobalt transition hover:bg-lavender"
          >
            Full explorer →
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap rounded-xl bg-mist p-1">
          {[
            ['desc', 'Highest vol'],
            ['asc', 'Calmest'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => selectOrder(key)}
              className={`rounded-lg px-3.5 py-2 text-[10px] font-black transition ${order === key ? 'bg-white text-cobalt shadow-sm' : 'text-ink/45 hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-[.14em] text-ink/35">Panel</span>
          <select
            aria-label="Filter by universe tier"
            value={tier}
            onChange={(event) => selectTier(event.target.value)}
            className="h-9 rounded-xl border border-ink/10 bg-white px-3 text-[10px] font-black outline-none"
          >
            <option value="">All tiers</option>
            <option value="1">Tier 1 (trained)</option>
            <option value="2">Tier 2 (scored)</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">
          <span>{error}</span>
          <button type="button" onClick={reload} className="text-[10px] font-black underline">Retry</button>
        </div>
      )}

      {notFound.length > 0 && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[11px] font-semibold text-amber-800">
          Outside the 476-stock forecast universe: {notFound.join(', ')}
        </p>
      )}

      {isLoading ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl bg-mist/70" />)}
        </div>
      ) : !trackedSymbols.length ? (
        <div className="mt-5 surface p-8 text-center">
          <p className="text-sm font-bold">No portfolio or watchlist instruments yet</p>
          <p className="mt-1 text-xs text-ink/40">Add stocks to a watchlist above or connect your Upstox portfolio to see their volatility forecasts here.</p>
        </div>
      ) : !visible.length ? (
        <div className="mt-5 surface p-8 text-center">
          <p className="text-sm font-bold">No forecasts returned</p>
          <p className="mt-1 text-xs text-ink/40">Try switching tiers or adding more NSE stocks to your watchlist.</p>
        </div>
      ) : (
        <>
          <div className="ai-surface mt-5 rounded-[1.75rem] p-4 sm:p-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {visible.map((forecast) => (
              <ForecastCard key={forecast.symbol} forecast={forecast} />
            ))}
          </div></div>

          {pageCount > 1 && (
            <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-xl border border-ink/[.07] bg-white px-4 py-3 sm:flex-row">
              <p className="text-[10px] font-semibold text-ink/40">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, predictions.length)} of {predictions.length} stocks
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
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
                  onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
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
