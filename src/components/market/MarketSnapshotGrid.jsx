import { Link } from 'react-router-dom'
import DataSourceIndicator from '../DataSourceIndicator'
import Icon from '../ui/Icon'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

function RankingCard({ title, eyebrow, items, tone, loading, viewAll, emptyMessage }) {
  const positive = tone === 'positive'
  return (
    <article className="surface overflow-hidden p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h3 className="mt-2 text-lg font-black">{title}</h3>
          <Link to={viewAll} className={`mt-2 inline-flex items-center gap-1 text-[10px] font-black ${positive ? 'text-emerald-600' : 'text-coral'} hover:underline`}>
            View all <Icon name="chevron" className="h-3 w-3" />
          </Link>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${positive ? 'bg-emerald-500/10 text-emerald-600' : 'bg-coral/10 text-coral'}`}>
          <Icon name={positive ? 'arrowUp' : 'arrowDown'} className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-5 max-h-[13rem] space-y-2 overflow-y-auto pr-1 [scrollbar-color:rgba(79,70,229,.25)_transparent] [scrollbar-width:thin]">
        {loading && !items.length && [1, 2, 3].map((item) => <div key={item} className="h-11 animate-pulse rounded-xl bg-mist/70" />)}
        {items.map((item, index) => (
          <Link key={item.to} to={item.to} state={item.state} className="flex items-center justify-between gap-2 rounded-xl border border-ink/[.06] px-3 py-2.5 transition hover:border-cobalt/20 hover:bg-lavender/25">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="text-[9px] font-black text-ink/25">{String(index + 1).padStart(2, '0')}</span>
              <div className="min-w-0">
                <p className="text-xs font-black">{item.label}</p>
                <p className="mt-0.5 text-[10px] text-ink/60">{item.detail}</p>
              </div>
            </div>
            <span className={`shrink-0 text-xs font-black tabular-nums ${positive ? 'text-emerald-600' : 'text-coral'}`}>
              {positive ? '▲ +' : '▼ '}{item.change.toFixed(2)}%
            </span>
          </Link>
        ))}
        {!loading && !items.length && <p className="grid h-32 place-items-center text-center text-xs text-ink/60">{emptyMessage}</p>}
      </div>
    </article>
  )
}

function stockRows(stocks) {
  return stocks.map((stock) => ({
    label: stock.symbol,
    detail: money.format(stock.price),
    change: stock.changePercent,
    to: `/stocks/${encodeURIComponent(stock.symbol)}?exchange=${encodeURIComponent(stock.exchange || 'NSE')}`,
    state: { name: stock.name },
  }))
}

const sectorsPath = '/market-trends?view=sectors'

function sectorRows(sectors, positive) {
  return sectors
    .filter((sector) => sector.name !== 'Unclassified' && sector.stock_count === sector.priced_count
      && Number.isFinite(sector.average_change)
      && (positive ? sector.average_change > 0 : sector.average_change < 0))
    .sort((first, second) => positive
      ? second.average_change - first.average_change
      : first.average_change - second.average_change)
    .map((sector) => ({
      label: sector.name,
      detail: `${sector.advances} up · ${sector.declines} down`,
      change: sector.average_change,
      to: `${sectorsPath}&sector=${encodeURIComponent(sector.name)}`,
    }))
}

const indicesPath = '/market-trends?view=indices'

function indexRows(indices, positive) {
  return indices
    .filter((index) => Number.isFinite(index.change_percent) && (positive ? index.change_percent > 0 : index.change_percent < 0))
    .sort((first, second) => positive
      ? second.change_percent - first.change_percent
      : first.change_percent - second.change_percent)
    .map((index) => ({
      label: index.name,
      detail: `${number.format(index.level)} pts`,
      change: index.change_percent,
      to: `${indicesPath}&index=${encodeURIComponent(index.instrument_key)}`,
    }))
}

function MomentumCard({ data }) {
  const change = data.averageChange
  const state = change == null
    ? 'Awaiting market quotes'
    : change >= 0.75
      ? 'Strong positive momentum'
      : change >= 0.15
        ? 'Positive market bias'
        : change <= -0.75
          ? 'Strong negative momentum'
          : change <= -0.15
            ? 'Defensive market bias'
            : 'Mixed market momentum'
  const markerPosition = change == null ? 50 : Math.min(100, Math.max(0, ((change + 3) / 6) * 100))

  return (
    <article className="relative overflow-hidden rounded-2xl border border-black bg-black p-5 text-white shadow-soft sm:p-6">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-coral via-white/70 to-emerald-400" />
      <div className="relative flex items-start justify-between"><div><p className="text-[9px] font-black uppercase tracking-[.18em] text-white/45">Market pulse</p><h3 className="mt-2 text-lg font-black text-white">Average constituent move</h3></div><DataSourceIndicator source="lambda" label={false} /></div>
      <div className="relative mt-8"><p className={`text-3xl font-black tracking-[-.04em] tabular-nums ${change == null || change === 0 ? 'text-white/55' : change > 0 ? 'text-emerald-400' : 'text-coral'}`}>{change == null ? '--' : `${change > 0 ? '▲ +' : change < 0 ? '▼ ' : '— '}${number.format(change)}%`}</p><p className={`mt-2 text-xs font-black ${change == null || change === 0 ? 'text-white/40' : change > 0 ? 'text-emerald-300' : 'text-coral'}`}>{state}</p></div>
      <div className="relative mt-7">
        <div className="relative h-1.5 rounded-full bg-gradient-to-r from-coral via-white/70 to-emerald-400"><span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black shadow" style={{ left: `${markerPosition}%` }} /></div>
        <div className="mt-2 flex justify-between text-[8px] font-black uppercase tracking-wider text-white/35"><span>Bearish</span><span>Neutral</span><span>Bullish</span></div>
      </div>
      <p className="relative mt-5 border-t border-white/10 pt-4 text-[10px] leading-5 text-white/45">Equal-weighted mean of today&apos;s percentage move across {data.coverage || 0} covered Nifty 500 stocks. This is not the Nifty 500 index return.</p>
    </article>
  )
}

function BreadthCard({ data }) {
  const total = data.coverage || 1
  const advanceWidth = `${(data.advances / total) * 100}%`
  const declineWidth = `${(data.declines / total) * 100}%`
  return (
    <article className="surface p-5 sm:p-6">
      <div className="flex items-center justify-between"><div><p className="eyebrow">Participation</p><h3 className="mt-2 text-lg font-black">Advance / decline</h3></div><DataSourceIndicator source="lambda" label={false} /></div>
      <div className="mt-7 flex items-end gap-3"><div><p className="text-3xl font-black tracking-[-.04em] text-emerald-600">{data.loading ? '--' : data.advances}</p><p className="mt-1 text-[9px] font-black uppercase tracking-wider text-ink/35">Advancing</p></div><span className="pb-4 text-ink/15">/</span><div><p className="text-3xl font-black tracking-[-.04em] text-coral">{data.loading ? '--' : data.declines}</p><p className="mt-1 text-[9px] font-black uppercase tracking-wider text-ink/35">Declining</p></div></div>
      <div className="mt-6 flex h-2 overflow-hidden rounded-full bg-mist"><span className="bg-emerald-500" style={{ width: advanceWidth }} /><span className="bg-coral" style={{ width: declineWidth }} /></div>
      <p className="mt-4 text-[10px] leading-5 text-ink/40">Number of covered Nifty 500 stocks trading above versus below their previous close. {data.unchanged ? `${data.unchanged} unchanged.` : ''}</p>
    </article>
  )
}

export default function MarketSnapshotGrid({ data, view = 'movers', onViewChange }) {
  const showSectors = view === 'sectors'
  const showIndices = view === 'indices'
  const universeLabel = data.universe === 'NIFTY_500' ? 'Nifty 500' : 'eligible NSE equities'
  const updatedLabel = data.updatedAt
    ? new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(data.updatedAt))
    : null
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Market trends · {universeLabel}</p>
          <h2 className="mt-2 text-2xl font-black tracking-[-.035em]">What is moving today</h2>
          <p className="mt-1 text-xs font-semibold text-ink/60">
            {showIndices
              ? 'Official Nifty sector indices ranked by their move from the previous close.'
              : showSectors
              ? 'Sectors are ranked by average stock move from the previous close. Rankings include sectors with full quote coverage.'
              : `Movers are ranked across current ${universeLabel} constituents.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DataSourceIndicator source="lambda" />
          <span className="text-[10px] font-semibold text-ink/55">{updatedLabel ? `Updated ${updatedLabel}` : 'Refreshes every minute'}</span>
        </div>
      </div>
      <div role="group" aria-label="Market trends views" className="mb-4 flex w-fit flex-wrap gap-1 rounded-xl bg-mist p-1">
        {[['movers', 'Movers'], ['sectors', 'Sectors'], ['indices', 'Index Returns']].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            onClick={() => onViewChange(value)}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-ink/70 focus-visible:outline focus-visible:outline-cobalt aria-pressed:bg-white aria-pressed:text-cobalt"
          >
            {label}
          </button>
        ))}
      </div>
      {data.error && <p className="mb-3 rounded-2xl border border-coral/10 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">{data.error}</p>}
      {showIndices && data.indicesError && <p role="status" className="mb-3 rounded-2xl border border-coral/10 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">{data.indicesError}</p>}
      {data.partial && <p className="mb-3 rounded-2xl border border-amber-300/30 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-700">Some quote batches were unavailable. Rankings may be incomplete.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[true, false].map((positive) => {
          const type = positive ? 'gainers' : 'losers'
          const sectors = data.sectors || []
          const indices = data.indices || []
          const items = showIndices ? indexRows(indices, positive) : showSectors ? sectorRows(sectors, positive) : stockRows(data[type])
          const loading = data.loading || (!data.error && (
            (showSectors && data.sectors === undefined) || (showIndices && !data.indicesError && data.indices === undefined)
          ))
          return (
            <RankingCard
              key={type}
              title={showIndices
                ? (positive ? 'Leading indices' : 'Lagging indices')
                : showSectors ? (positive ? 'Leading sectors' : 'Lagging sectors') : (positive ? 'Top gainers' : 'Top losers')}
              eyebrow={positive ? 'Momentum up' : 'Momentum down'}
              items={items}
              tone={positive ? 'positive' : 'negative'}
              loading={loading}
              viewAll={showIndices ? indicesPath : showSectors ? sectorsPath : `/market-trends?type=${type}`}
              emptyMessage={showIndices && indices.some((index) => Number.isFinite(index.change_percent))
                ? (positive ? 'No quoted indices are up.' : 'No quoted indices are down.')
                : showSectors && sectors.length
                ? (positive ? 'No fully covered sectors are up.' : 'No fully covered sectors are down.')
                : 'Market quote data is unavailable.'}
            />
          )
        })}
        <MomentumCard data={data} />
        <BreadthCard data={data} />
      </div>
    </section>
  )
}
