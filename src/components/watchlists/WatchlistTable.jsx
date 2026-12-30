import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import DataSourceIndicator from '../DataSourceIndicator'
import Icon from '../ui/Icon'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const ROW_HEIGHT = 72
const PAGE_SIZE = 25
const OVERSCAN = 3
const PREFETCH_ROWS = 4

function StockRow({ item, quote, pending, onRemove }) {
  const symbol = item.symbol || item.instrumentKey
  const change = quote?.changePercent
  return (
    <div className="group grid h-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-5 sm:px-6">
      <Link to={`/stocks/${encodeURIComponent(symbol)}?exchange=${encodeURIComponent(item.exchange || quote?.exchange || 'NSE')}`} state={{ name: quote?.name || item.name }} className="min-w-0 rounded-lg focus-visible:outline-none"><div className="flex items-center gap-2"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-[10px] font-black text-forest">{symbol.slice(0, 2)}</span><div className="min-w-0"><p className="truncate text-sm font-bold group-hover:text-cobalt">{symbol}</p><p className="mt-0.5 truncate text-[11px] text-ink/38">{quote?.name || item.name || 'NSE equity'}</p></div></div></Link>
      <Link to={`/stocks/${encodeURIComponent(symbol)}?exchange=${encodeURIComponent(item.exchange || quote?.exchange || 'NSE')}`} state={{ name: quote?.name || item.name }} className="whitespace-nowrap rounded-lg text-right focus-visible:outline-none"><p className="text-sm font-bold tabular-nums group-hover:text-cobalt">{quote ? money.format(quote.price) : '--'}</p><p className={`mt-1 text-[10px] font-bold ${change == null || change === 0 ? 'text-ink/30' : change > 0 ? 'text-emerald-600' : 'text-coral'}`}>{change == null ? 'Awaiting price' : `${change > 0 ? '▲ +' : change < 0 ? '▼ ' : '— '}${change.toFixed(2)}%`}</p></Link>
      <button type="button" onClick={onRemove} disabled={pending || item.id == null} className="grid h-9 w-9 place-items-center rounded-xl text-ink/25 hover:bg-coral/10 hover:text-coral disabled:opacity-30" aria-label={`Remove ${symbol}`}><Icon name={pending ? 'clock' : 'close'} className="h-4 w-4" /></button>
    </div>
  )
}

function VirtualizedWatchlist({ items, label, market, loading, pendingAction, onRemove }) {
  const viewport = useRef(null)
  const [pageCount, setPageCount] = useState(1)
  const [range, setRange] = useState({ first: 0, last: 8 })
  const [focusedKey, setFocusedKey] = useState(null)
  const loadedCount = Math.min(items.length, pageCount * PAGE_SIZE)
  const hasMore = loadedCount < items.length

  const readViewport = useCallback((element) => {
    const first = Math.floor(element.scrollTop / ROW_HEIGHT)
    const last = Math.ceil((element.scrollTop + element.clientHeight) / ROW_HEIGHT)
    setRange((previous) => previous.first === first && previous.last === last ? previous : { first, last })
    if (hasMore && last + PREFETCH_ROWS >= loadedCount) {
      setPageCount((previous) => Math.max(previous, pageCount + 1))
    }
  }, [hasMore, loadedCount, pageCount])

  useLayoutEffect(() => {
    const element = viewport.current
    readViewport(element)
    const observer = new ResizeObserver(() => readViewport(element))
    observer.observe(element)
    return () => observer.disconnect()
  }, [readViewport])

  const first = Math.min(Math.max(0, range.first - OVERSCAN), loadedCount)
  const last = Math.min(range.last + OVERSCAN, loadedCount)
  const indices = Array.from({ length: Math.max(0, last - first) }, (_, offset) => first + offset)
  // Keep an active keyboard target mounted if the user scrolls it out of view.
  if (focusedKey !== null) {
    const index = items.findIndex((item) => (item.id ?? item.instrumentKey) === focusedKey)
    if (index >= 0 && index < loadedCount && (index < first || index >= last)) {
      indices.push(index)
      indices.sort((left, right) => left - right)
    }
  }

  return (
    <div>
      <div
        ref={viewport}
        role="region"
        aria-label={label}
        aria-busy={loading}
        tabIndex={0}
        onScroll={(event) => readViewport(event.currentTarget)}
        className="overflow-y-auto focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt"
        style={{ maxHeight: 'min(58vh, 34rem)' }}
      >
        <div role="list" style={{ height: loadedCount * ROW_HEIGHT }} className="relative">
          {indices.map((index) => {
            const item = items[index]
            const key = item.id ?? item.instrumentKey
            return (
              <div
                key={key}
                role="listitem"
                aria-posinset={index + 1}
                aria-setsize={items.length}
                className={`absolute inset-x-0 ${index > 0 ? 'border-t border-ink/[.06]' : ''}`}
                style={{ top: index * ROW_HEIGHT, height: ROW_HEIGHT }}
                onFocusCapture={() => setFocusedKey(key)}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setFocusedKey((current) => current === key ? null : current)
                  }
                }}
              >
                <StockRow item={item} quote={market.getWatchlistQuote(item)} pending={pendingAction === `remove:${item.id}`} onRemove={() => onRemove(item)} />
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/[.06] px-6 py-3">
        <p role="status" className="text-[10px] font-semibold text-ink/55">
          {hasMore ? `${loadedCount} of ${items.length} instruments loaded` : `${items.length} instruments`}
        </p>
        <div className="flex items-center gap-3">
          {hasMore && <button type="button" onClick={() => setPageCount((previous) => previous + 1)} className="rounded-md px-1 py-1 text-[10px] font-bold text-cobalt hover:underline">Load more</button>}
          <DataSourceIndicator source={market.live ? 'fargate' : 'lambda'} />
        </div>
      </div>
    </div>
  )
}

export default function WatchlistTable({ items, market, loading, selectedId, selectedName, pendingAction, onRemove }) {
  if (loading && !items.length) return <div className="space-y-3 p-6">{[1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-2xl bg-mist/70" />)}</div>
  if (!selectedId) return <div className="grid min-h-56 place-items-center p-8 text-center"><div><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gold/40"><Icon name="plus" /></span><p className="mt-4 text-sm font-bold">Create your first watchlist</p><p className="mt-1 text-xs text-ink/40">Then search the market and add the stocks that matter.</p></div></div>
  if (!items.length) return <div className="grid min-h-56 place-items-center p-8 text-center"><div><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mist"><Icon name="search" /></span><p className="mt-4 text-sm font-bold">Nothing here yet</p><p className="mt-1 text-xs text-ink/40">Use market search to add an NSE equity.</p></div></div>
  return <VirtualizedWatchlist key={selectedId} items={items} label={selectedName || 'Watchlist instruments'} market={market} loading={loading} pendingAction={pendingAction} onRemove={onRemove} />
}
