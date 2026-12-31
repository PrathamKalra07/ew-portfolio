import { useMemo, useState } from 'react'
import { Bookmark, ChevronLeft, ChevronRight, ListPlus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { stockForecastPath } from '../../lib/stockRoutes'
import { addWatchlistItem, createWatchlist, getWatchlist, normalizeWatchlistItems } from '../../lib/watchlistApi'
import { finite } from '../../lib/workbenchMetrics'
import { changePct, moveTone, pct, sessionDate, snapshotTime, WorkbenchNotice } from './WorkbenchShared'

const empty = { query: '', sector: '', regime: '', turnover: '', metric: 'medianPct', comparison: 'max', threshold: '' }
const metrics = {
  medianPct: 'Annualized forecast volatility (%)',
  expectedMove5dPct: 'Typical five-session swing (%)',
  movePct: 'Market session move (%)',
  bandWidth: 'Forecast range width (pp)',
}
const sorts = {
  high: ['medianPct', -1], low: ['medianPct', 1], turnover: ['turnoverCr', -1], move: ['movePct', -1], symbol: ['symbol', 1],
}
const PAGE_LENGTH = 15
const filterField = 'field mt-1.5 w-full bg-white'

function loadScreens(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value.filter((screen) => typeof screen.name === 'string' && screen.criteria && typeof screen.criteria === 'object') : []
  } catch {
    return []
  }
}

function matches(row, filters) {
  const term = filters.query.trim().toUpperCase()
  if (term && !`${row.symbol} ${row.name}`.toUpperCase().includes(term)) return false
  if (filters.sector && row.sector !== filters.sector) return false
  if (filters.regime && row.regime !== filters.regime) return false
  const turnover = finite(filters.turnover)
  if (turnover != null && (row.turnoverCr == null || row.turnoverCr < turnover)) return false
  const threshold = finite(filters.threshold)
  if (threshold == null) return true
  const value = row[filters.metric]
  return Number.isFinite(value) && (filters.comparison === 'min' ? value >= threshold : value <= threshold)
}

function sorted(rows, sort) {
  const [key, sign] = sorts[sort]
  return rows.sort((a, b) => {
    if (key === 'symbol') return a.symbol.localeCompare(b.symbol)
    if (a[key] == null) return b[key] == null ? a.symbol.localeCompare(b.symbol) : 1
    if (b[key] == null) return -1
    return sign * (a[key] - b[key]) || a.symbol.localeCompare(b.symbol)
  })
}

export default function WorkbenchScreener({ account, forecasts, quotes, market, marketError }) {
  const storageKey = `smartnifty.workbench.screens.v1:${account}`
  const [filters, setFilters] = useState(empty)
  const [sort, setSort] = useState('high')
  const [selection, setSelection] = useState(new Set())
  const [page, setPage] = useState(0)
  const [screens, setScreens] = useState(() => loadScreens(storageKey))
  const [activeScreen, setActiveScreen] = useState('')
  const [form, setForm] = useState('')
  const [name, setName] = useState('')
  const [pendingList, setPendingList] = useState(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  const universe = useMemo(() => forecasts.predictions
    .filter((item) => item.horizonDays === 5 && item.symbol)
    .map((item) => {
      const info = item.instrumentKey?.startsWith('NSE_EQ|') ? quotes.get(item.symbol) : null
      return {
        ...item, name: info?.name || item.symbol, sector: info?.sector || 'Unclassified',
        turnoverCr: info?.turnoverCr ?? null, movePct: info?.movePct ?? null,
        bandWidth: item.band80 ? item.band80.highPct - item.band80.lowPct : null,
      }
    }), [forecasts.predictions, quotes])
  const sectors = [...new Set(universe.map((row) => row.sector))].sort()
  const matching = useMemo(() => sorted(universe.filter((row) => matches(row, filters)), sort), [universe, filters, sort])
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_LENGTH))
  const pageIndex = Math.min(page, pageCount - 1)
  const visible = matching.slice(pageIndex * PAGE_LENGTH, (pageIndex + 1) * PAGE_LENGTH)
  const selected = universe.filter((row) => selection.has(row.instrumentKey))

  function update(field, value) {
    setFilters((current) => ({ ...current, [field]: value }))
    setActiveScreen('')
    setPage(0)
  }

  function applyScreen(value) {
    setActiveScreen(value)
    const screen = screens.find((item) => item.name === value)
    if (!screen) return
    setFilters({ ...empty, ...screen.criteria })
    setSort(Object.hasOwn(sorts, screen.sort) ? screen.sort : 'high')
    setPage(0)
  }

  function toggle(key) {
    setSelection((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function saveScreen() {
    const label = name.trim()
    if (screens.some((row) => row.name.toLowerCase() === label.toLowerCase())) {
      setFeedback('A saved screen already has that name.')
      return
    }
    try {
      const next = [...screens, { name: label, criteria: filters, sort }]
      localStorage.setItem(storageKey, JSON.stringify(next))
      setScreens(next)
      setActiveScreen(label)
      setFeedback(`Saved “${label}”. Matching stocks update with the latest available data on this browser.`)
      setForm('')
    } catch {
      setFeedback('The browser could not save this screen.')
    }
  }

  async function saveWatchlist() {
    setBusy(true)
    setFeedback('')
    try {
      const list = pendingList || await createWatchlist(name.trim(), false)
      setPendingList(list)
      const existing = new Set(normalizeWatchlistItems(await getWatchlist(list.id)).map((row) => row.instrumentKey))
      const missing = selected.filter((row) => !existing.has(row.instrumentKey))
      const attempts = []
      for (let i = 0; i < missing.length; i += 4) {
        attempts.push(...await Promise.allSettled(missing.slice(i, i + 4).map((row) => addWatchlistItem({
          instrumentKey: row.instrumentKey, stockName: row.name, tradingSymbol: row.symbol,
        }, list.id))))
      }
      const failureCount = attempts.filter((attempt) => attempt.status === 'rejected').length
      if (failureCount) {
        setFeedback(`${failureCount} of ${selected.length} selected stocks could not be added. Retry to add the missing stocks to the same watchlist.`)
        return
      }
      setSelection(new Set())
      setFeedback(`Saved ${selected.length} ${selected.length === 1 ? 'stock' : 'stocks'} to “${name.trim()}”. Open Overview to see the watchlist.`)
      setForm('')
      setPendingList(null)
    } catch (error) {
      setFeedback(error.message)
    } finally {
      setBusy(false)
    }
  }

  function openForm(value) {
    setPendingList(null)
    setForm(value)
    setName('')
    setFeedback('')
  }

  return (
    <div className="space-y-5">
      {forecasts.error && <WorkbenchNotice>Forecast refresh failed. {forecasts.error}</WorkbenchNotice>}
      {marketError && <WorkbenchNotice>Sector and liquidity data could not refresh. Stocks without a quote or classification show a dash or Unclassified.</WorkbenchNotice>}
      <section className="surface p-4 sm:p-6" aria-labelledby="screen-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="screen-title" className="text-lg font-black">Screen five-session forecasts</h2>
            <p className="mt-1 text-sm text-ink/65">Filter the stocks SmartNifty currently covers.</p>
          </div>
          <button type="button" className="wb-secondary" disabled={forecasts.loading} onClick={forecasts.reload}>Refresh forecasts</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="wb-label">Stock search
            <span className="relative block"><Search aria-hidden="true" size={16} className="absolute left-3 top-5 text-ink/55" />
              <input className={`${filterField} pl-9`} type="search" placeholder="Symbol or company" value={filters.query} onChange={(event) => update('query', event.target.value)} />
            </span>
          </label>
          <label className="wb-label">Sector
            <select className={filterField} aria-label="Sector" value={filters.sector} onChange={(event) => update('sector', event.target.value)}>
              <option value="">All sectors</option>
              {filters.sector && !sectors.includes(filters.sector) && <option>{filters.sector}</option>}
              {sectors.map((sector) => <option key={sector}>{sector}</option>)}
            </select>
          </label>
          <label className="wb-label">Volatility band
            <select className={filterField} aria-label="Volatility band" value={filters.regime} onChange={(event) => update('regime', event.target.value)}>
              <option value="">All bands</option>
              <option value="Calm">Calm · under 22%</option><option value="Moderate">Moderate · 22% to under 40%</option>
              <option value="Elevated">Elevated · 40% to under 65%</option><option value="High">High · 65% and above</option>
            </select>
          </label>
          <label className="wb-label">Minimum estimated turnover (₹ crore)
            <input className={filterField} type="number" min="0" step="any" value={filters.turnover} placeholder="Any" onChange={(event) => update('turnover', event.target.value)} />
          </label>
        </div>
        <details open={filters.threshold !== '' ? true : undefined} className="mt-4 rounded-xl border border-ink/10 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold text-ink/80">Custom metric filter</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
            <label className="wb-label">Metric
              <select className={filterField} aria-label="Metric" value={filters.metric} onChange={(event) => update('metric', event.target.value)}>
                {Object.entries(metrics).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
              </select>
            </label>
            <label className="wb-label">Condition
              <select className={filterField} aria-label="Condition" value={filters.comparison} onChange={(event) => update('comparison', event.target.value)}>
                <option value="max">At most</option><option value="min">At least</option>
              </select>
            </label>
            <label className="wb-label">Threshold
              <input className={filterField} type="number" step="any" value={filters.threshold} placeholder="Enter a value" onChange={(event) => update('threshold', event.target.value)} />
            </label>
          </div>
        </details>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="wb-label min-w-40">Saved screens
            <select className={filterField} aria-label="Saved screens" value={activeScreen} onChange={(event) => applyScreen(event.target.value)}>
              <option value="">Choose a saved screen</option>
              {screens.map((item) => <option key={item.name}>{item.name}</option>)}
            </select>
          </label>
          <button type="button" className="wb-secondary" onClick={() => openForm('screen')} disabled={busy}><Bookmark size={15} aria-hidden="true" /> Save screen</button>
          <button type="button" className="wb-secondary" onClick={() => openForm('watchlist')} disabled={!selected.length || busy}><ListPlus size={16} aria-hidden="true" /> Save selected stocks{selected.length ? ` (${selected.length})` : ''}</button>
          <button type="button" className="wb-secondary" onClick={() => { setFilters(empty); setSort('high'); setPage(0); setActiveScreen('') }}>Reset filters</button>
        </div>
        {form && (
          <form className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-lavender/55 p-3" onSubmit={(event) => {
            event.preventDefault()
            if (!name.trim() || busy || (form === 'watchlist' && !selected.length)) return
            if (form === 'screen') saveScreen()
            else saveWatchlist()
          }}>
            <label className="wb-label flex-1 min-w-36">{form === 'screen' ? 'Screen name (saved in this browser)' : 'New watchlist name'}
              <input className={filterField} maxLength={45} required value={name} disabled={busy || Boolean(pendingList)} onChange={(event) => setName(event.target.value)} />
            </label>
            <button type="submit" className="button-primary" disabled={busy || (form === 'watchlist' && !selected.length)}>{busy ? 'Saving…' : pendingList ? 'Retry' : 'Save'}</button>
            <button type="button" className="wb-secondary" disabled={busy} onClick={() => setForm('')}>Cancel</button>
          </form>
        )}
        {feedback && <p className="mt-3 text-sm font-semibold text-ink/75" role="status">{feedback}</p>}
      </section>

      <section className="surface overflow-hidden" aria-labelledby="screen-results">
        <header className="flex flex-wrap items-end justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h2 id="screen-results" className="text-lg font-black">{matching.length} matching {matching.length === 1 ? 'stock' : 'stocks'}</h2>
            <p className="mt-1 text-xs text-ink/65">Latest forecast reference close {sessionDate(forecasts.asOfDate)} · NSE market snapshot {snapshotTime(market.updatedAt)}</p>
          </div>
          <label className="wb-label">Sort by
            <select className={filterField} aria-label="Sort by" value={sort} onChange={(event) => { setSort(event.target.value); setActiveScreen(''); setPage(0) }}>
              <option value="high">Highest volatility</option><option value="low">Lowest volatility</option>
              <option value="turnover">Highest estimated turnover</option><option value="move">Largest gain first</option><option value="symbol">Stock symbol</option>
            </select>
          </label>
        </header>
        {visible.length ? (
          <div className="overflow-x-auto">
            <table className="wb-table min-w-[750px]">
              <thead><tr><th scope="col"><span className="sr-only">Select</span></th><th scope="col">Stock</th><th scope="col">Sector</th><th scope="col">Median / 80% vol. range</th><th scope="col">5-session swing</th><th scope="col">Est. turnover</th><th scope="col">Session move</th></tr></thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.instrumentKey || row.symbol}>
                    <td><input type="checkbox" className="h-4 w-4 accent-cobalt" aria-label={`Select ${row.symbol}`} disabled={!row.instrumentKey || busy}
                      checked={selection.has(row.instrumentKey)} onChange={() => toggle(row.instrumentKey)} /></td>
                    <th scope="row">
                      <Link className="font-bold text-cobalt hover:underline" to={stockForecastPath(row.symbol)}>{row.symbol}</Link>
                      {row.asOfDate !== forecasts.asOfDate && <span className="block text-xs font-normal text-ink/65">{sessionDate(row.asOfDate)} close</span>}
                    </th>
                    <td>{row.sector}</td>
                    <td><strong>{pct(row.medianPct)}</strong><span className="mt-0.5 block text-xs text-ink/65">{row.band80 ? `${pct(row.band80.lowPct)} to ${pct(row.band80.highPct)}` : 'Range unavailable'}</span></td>
                    <td>{row.expectedMove5dPct == null ? '—' : `±${pct(row.expectedMove5dPct)}`}</td>
                    <td>{row.turnoverCr == null ? '—' : `₹${row.turnoverCr.toFixed(1)} cr`}</td>
                    <td className={moveTone(row.movePct)}>{changePct(row.movePct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="border-t border-ink/10 px-5 py-8 text-sm text-ink/65">{forecasts.loading ? 'Loading forecasts…' : 'No stocks match these filters.'}</p>}
        <footer className="flex flex-wrap items-start justify-between gap-3 border-t border-ink/10 px-4 py-3 text-xs leading-5 text-ink/65 sm:px-6">
          <details className="max-w-xl">
            <summary className="cursor-pointer font-semibold text-ink/80">How to read these numbers</summary>
            <dl className="mt-2 space-y-2">
              <div><dt className="inline font-semibold text-ink">Annualized volatility.</dt> <dd className="inline">The median is the model’s 50th-percentile estimate for price variability. The 80% range spans the 10th and 90th percentiles.</dd></div>
              <div><dt className="inline font-semibold text-ink">Five-session swing.</dt> <dd className="inline">An approximate size for a price move over five sessions, in either direction. Actual moves can exceed it.</dd></div>
              <div><dt className="inline font-semibold text-ink">Estimated turnover.</dt> <dd className="inline">Last price × shares traded so far in the session.</dd></div>
            </dl>
          </details>
          {pageCount > 1 && (
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Previous results page" className="wb-secondary" onClick={() => setPage(pageIndex - 1)} disabled={!pageIndex}><ChevronLeft size={16} /></button>
              <span>{pageIndex + 1} of {pageCount}</span>
              <button type="button" aria-label="Next results page" className="wb-secondary" onClick={() => setPage(pageIndex + 1)} disabled={pageIndex + 1 >= pageCount}><ChevronRight size={16} /></button>
            </div>
          )}
        </footer>
      </section>
    </div>
  )
}
