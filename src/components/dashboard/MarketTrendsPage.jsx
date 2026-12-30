import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getMarketTrends } from '../../lib/upstoxRest'
import DataSourceIndicator from '../DataSourceIndicator'
import MarketIndices from '../market/MarketIndices'
import MarketSectors from '../market/MarketSectors'
import Icon from '../ui/Icon'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })

function MoversList({ title, items, positive, rankOffset }) {
  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center justify-between border-b border-ink/[.07] px-5 py-4 sm:px-6"><div><p className={`text-[9px] font-black uppercase tracking-[.18em] ${positive ? 'text-emerald-600' : 'text-coral'}`}>{positive ? 'Momentum up' : 'Momentum down'}</p><h2 className="mt-1 text-xl font-black">{title}</h2></div><span className={`grid h-10 w-10 place-items-center rounded-xl ${positive ? 'bg-emerald-500/10 text-emerald-600' : 'bg-coral/10 text-coral'}`}><Icon name={positive ? 'arrowUp' : 'arrowDown'} className="h-4 w-4" /></span></div>
      <div className="grid grid-cols-[3rem_minmax(0,1fr)_auto_auto] gap-3 border-b border-ink/[.06] bg-cream/70 px-5 py-2.5 text-[9px] font-black uppercase tracking-wider text-ink/30 sm:px-6"><span>Rank</span><span>Stock</span><span className="hidden text-right sm:block">Volume</span><span className="text-right">Move</span></div>
      <div className="divide-y divide-ink/[.06]">
        {items.map((item, index) => {
          const originalRank = rankOffset + index + 1
          return <Link key={`${item.exchange}-${item.symbol}`} to={`/stocks/${encodeURIComponent(item.symbol)}?exchange=${encodeURIComponent(item.exchange || 'NSE')}`} state={{ name: item.name }} className="group grid grid-cols-[3rem_minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-lavender/20 sm:px-6"><span className="text-[10px] font-black text-ink/25">{String(originalRank).padStart(2, '0')}</span><div className="min-w-0"><p className="truncate text-xs font-black group-hover:text-cobalt">{item.symbol}</p><p className="mt-0.5 truncate text-[9px] text-ink/35">{item.name}</p><p className="mt-1 text-[10px] font-bold tabular-nums text-ink/55">{money.format(item.price)}</p></div><span className="hidden min-w-16 text-right text-[10px] font-semibold text-ink/40 sm:block">{item.volume ? compact.format(item.volume) : '—'}</span><span className={`min-w-16 text-right text-xs font-black ${item.changePercent > 0 ? 'text-emerald-600' : item.changePercent < 0 ? 'text-coral' : 'text-ink/45'}`}>{item.changePercent > 0 ? '▲ +' : item.changePercent < 0 ? '▼ ' : '— '}{item.changePercent.toFixed(2)}%</span></Link>
        })}
        {!items.length && <div className="grid min-h-40 place-items-center px-6 text-center text-xs font-semibold text-ink/35">No matching stocks in this list.</div>}
      </div>
    </section>
  )
}

export default function MarketTrendsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const showSectors = searchParams.get('view') === 'sectors'
  const showIndices = searchParams.get('view') === 'indices'
  const activeType = searchParams.get('type') === 'losers' ? 'losers' : 'gainers'
  const [data, setData] = useState({ gainers: [], losers: [], coverage: 0, advances: 0, declines: 0, unchanged: 0, updatedAt: null })
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const result = await getMarketTrends({
          limit: showIndices ? 1 : 500,
          minVolume: 1,
          includeSectors: !showIndices,
          includeIndices: showIndices,
        })
        if (active) { setData(result); setError('') }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    const timer = window.setInterval(load, 60_000)
    return () => { active = false; window.clearInterval(timer) }
  }, [showIndices])

  const updated = data.updatedAt ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(data.updatedAt)) : null
  const pageSize = 20
  const activeItems = data[activeType] || []
  const filteredItems = useMemo(() => {
    const needle = query.trim().toUpperCase()
    if (!needle) return activeItems
    return activeItems.filter((item) => item.symbol.includes(needle) || item.name?.toUpperCase().includes(needle))
  }, [activeItems, query])
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageItems = filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const loadingStocks = loading || (!error && data.indices !== undefined)

  function switchType(type) {
    setSearchParams({ type })
    setPage(1)
  }

  function selectSector(name) {
    const params = new URLSearchParams(searchParams)
    params.set('view', 'sectors')
    if (name) params.set('sector', name)
    else params.delete('sector')
    setSearchParams(params)
  }

  function updateQuery(value) {
    setQuery(value)
    setPage(1)
  }

  const viewTabs = (
    <nav aria-label="Market trends views" className="flex w-fit flex-wrap gap-1 rounded-xl bg-mist p-1">
      <Link
        to={`?type=${activeType}`}
        aria-current={showSectors || showIndices ? undefined : 'page'}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-ink/70 aria-[current=page]:bg-white aria-[current=page]:text-cobalt"
      >
        Movers
      </Link>
      <Link
        to={`?view=sectors&type=${activeType}`}
        aria-current={showSectors ? 'page' : undefined}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-ink/70 aria-[current=page]:bg-white aria-[current=page]:text-cobalt"
      >
        Sectors
      </Link>
      <Link
        to={`?view=indices&type=${activeType}`}
        aria-current={showIndices ? 'page' : undefined}
        className="rounded-lg px-4 py-2 text-sm font-semibold text-ink/70 aria-[current=page]:bg-white aria-[current=page]:text-cobalt"
      >
        Index Returns
      </Link>
    </nav>
  )

  if (showIndices) {
    const indices = data.indices || []
    const indexError = error || data.indicesError
    const waiting = loading || (data.indices === undefined && !indexError)
    return (
      <div className="space-y-6">
        <header>
          <p className="eyebrow">NSE benchmarks</p>
          <h1 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-5xl">Index returns</h1>
          <p className="mt-3 text-sm text-ink/65">Compare official sector benchmarks such as Nifty Bank, Nifty IT, and Nifty Auto.</p>
        </header>
        {viewTabs}
        {indexError && (
          <p role="status" className="rounded-xl bg-coral/5 p-4 text-sm text-ink">
            {indices.length ? 'Refresh failed. Showing the last available index quotes.' : indexError}
          </p>
        )}
        {waiting ? <p role="status" className="surface p-5 text-sm text-ink/65">Loading index returns…</p> : (
          <MarketIndices indices={indices} selectedKey={searchParams.get('index')} />
        )}
      </div>
    )
  }

  if (showSectors) {
    return (
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Nifty 500</p>
            <h1 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-5xl">Sector performance</h1>
            <p className="mt-3 text-sm text-ink/65">Compare sector moves and see which stocks are driving them.</p>
          </div>
          {updated && (
            <div className="flex items-center gap-2 text-xs font-semibold text-ink/65">
              <DataSourceIndicator source="lambda" />
              <time dateTime={data.updatedAt}>Snapshot {updated} IST</time>
            </div>
          )}
        </header>
        {viewTabs}
        {error && (
          <p role="status" className="rounded-xl bg-coral/5 p-4 text-sm text-ink">
            {updated ? 'Refresh failed. Showing the last available snapshot.' : error}
          </p>
        )}
        {data.partial && <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Some quote batches were unavailable. Check coverage before comparing sectors.</p>}
        {loadingStocks ? <p role="status" className="surface p-5 text-sm text-ink/65">Loading sector performance…</p> : (!error || updated) && (
          <MarketSectors
            sectors={data.sectors || []}
            selectedName={searchParams.get('sector')}
            onSelect={selectSector}
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {viewTabs}
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"><div><p className="eyebrow">Nifty 500 · Complete ranking</p><h1 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-5xl">Market movers</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-ink/45">Switch between advancing and declining constituents, ranked by movement from the previous close.</p></div><label className="relative w-full lg:w-80"><Icon name="search" className="absolute left-3 top-3 h-5 w-5 text-ink/25" /><input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Filter these rankings..." className="field w-full pl-10" /></label></section>

      <section className="grid overflow-hidden rounded-2xl border border-cobalt/10 bg-gradient-to-r from-lavender/45 via-white to-mint/45 shadow-soft sm:grid-cols-4"><div className="p-5"><p className="eyebrow">Coverage</p><p className="mt-2 text-2xl font-black">{data.coverage || '—'}</p></div><div className="border-t border-ink/[.06] p-5 sm:border-l sm:border-t-0"><p className="eyebrow">Advancing</p><p className="mt-2 text-2xl font-black text-emerald-600">{data.advances}</p></div><div className="border-t border-ink/[.06] p-5 sm:border-l sm:border-t-0"><p className="eyebrow">Declining</p><p className="mt-2 text-2xl font-black text-coral">{data.declines}</p></div><div className="border-t border-ink/[.06] p-5 sm:border-l sm:border-t-0"><div className="flex items-center gap-2"><DataSourceIndicator source="lambda" /><p className="eyebrow">Updated</p></div><p className="mt-2 text-xs font-bold text-ink/55">{updated || 'Loading…'}</p></div></section>

      {error && <div className="rounded-xl border border-coral/15 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">{error}</div>}
      {data.partial && <div className="rounded-xl border border-amber-300/30 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700">Some quote batches were unavailable. Rankings may be incomplete.</div>}
      <div className="flex w-fit rounded-xl bg-mist p-1"><button type="button" onClick={() => switchType('gainers')} className={`rounded-lg px-5 py-2.5 text-[11px] font-black ${activeType === 'gainers' ? 'bg-white text-emerald-600 shadow-sm' : 'text-ink/40 hover:text-ink'}`}>Gainers ({data.gainers.length})</button><button type="button" onClick={() => switchType('losers')} className={`rounded-lg px-5 py-2.5 text-[11px] font-black ${activeType === 'losers' ? 'bg-white text-coral shadow-sm' : 'text-ink/40 hover:text-ink'}`}>Losers ({data.losers.length})</button></div>

      {loadingStocks ? <div className="h-96 animate-pulse rounded-2xl bg-mist/70" /> : <><MoversList title={activeType === 'gainers' ? 'All gainers' : 'All losers'} items={pageItems} positive={activeType === 'gainers'} rankOffset={(currentPage - 1) * pageSize} /><div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-ink/[.07] bg-white px-4 py-3 sm:flex-row"><p className="text-[10px] font-semibold text-ink/40">Showing {filteredItems.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredItems.length)} of {filteredItems.length}</p><div className="flex items-center gap-2"><button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1} className="rounded-lg border border-ink/10 px-3 py-2 text-[10px] font-black text-ink/55 disabled:opacity-30">Previous</button><span className="min-w-20 text-center text-[10px] font-bold text-ink/45">Page {currentPage} / {pageCount}</span><button type="button" onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={currentPage === pageCount} className="rounded-lg border border-ink/10 px-3 py-2 text-[10px] font-black text-ink/55 disabled:opacity-30">Next</button></div></div></>}
    </div>
  )
}
