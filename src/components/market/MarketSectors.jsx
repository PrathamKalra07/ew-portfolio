import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../ui/Icon'

const priceFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const volumeFormat = new Intl.NumberFormat('en-IN', { notation: 'compact' })

function Move({ value }) {
  if (!Number.isFinite(value)) return <span className="text-ink/55" aria-label="Move unavailable">—</span>

  const tone = value > 0 ? 'text-emerald-700' : value < 0 ? 'text-coral' : 'text-ink/70'
  return <span className={`font-semibold tabular-nums ${tone}`}>{value > 0 ? '+' : ''}{value.toFixed(2)}%</span>
}

function Breadth({ sector }) {
  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-mist" aria-hidden="true">
        <span className="bg-emerald-500" style={{ width: `${100 * sector.advances / sector.stock_count}%` }} />
        <span className="bg-coral" style={{ width: `${100 * sector.declines / sector.stock_count}%` }} />
        <span className="bg-ink/30" style={{ width: `${100 * sector.unchanged / sector.stock_count}%` }} />
      </div>
      <p className="flex flex-wrap gap-x-2 text-xs text-ink/65">
        <span>{sector.advances} up</span>
        <span>{sector.declines} down</span>
        <span>{sector.unchanged} flat</span>
      </p>
    </div>
  )
}

function SectorStocks({ sector, onBack }) {
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('highest')
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const stocks = sector.stocks.filter((stock) => {
    if (search && !stock.symbol.toLowerCase().includes(search) && !stock.name.toLowerCase().includes(search)) return false
    if (filter === 'gainers') return stock.change_percent > 0
    if (filter === 'losers') return stock.change_percent < 0
    return true
  })
  stocks.sort((first, second) => {
    if (sort === 'symbol') return first.symbol.localeCompare(second.symbol)
    if (first.change_percent == null) return second.change_percent == null ? 0 : 1
    if (second.change_percent == null) return -1
    return sort === 'lowest'
      ? first.change_percent - second.change_percent
      : second.change_percent - first.change_percent
  })

  return (
    <section className="surface min-w-0 overflow-hidden">
      <header className="space-y-3 border-b border-ink/10 p-4 sm:p-5">
        <button type="button" onClick={onBack} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-cobalt hover:underline">
          <Icon name="chevron" className="h-4 w-4 rotate-180" />
          All sectors
        </button>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">{sector.name}</h2>
          <p className="text-sm"><span className="mr-2 text-ink/65">Average stock move</span><Move value={sector.average_change} /></p>
        </div>
        <Breadth sector={sector} />
        <p className="text-xs text-ink/65">{sector.priced_count} of {sector.stock_count} stocks with valid quotes</p>
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 text-sm">
            Show
            <select className="field w-auto" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">All stocks</option>
              <option value="gainers">Gainers</option>
              <option value="losers">Losers</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            Sort
            <select className="field w-auto" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="highest">Highest move</option>
              <option value="lowest">Lowest move</option>
              <option value="symbol">Symbol</option>
            </select>
          </label>
        </div>
        <label className="relative block">
          <Icon name="search" className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-ink/40" />
          <input
            type="search"
            aria-label={`Search stocks in ${sector.name}`}
            className="field w-full pl-10"
            placeholder="Search by stock name or symbol"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </header>
      {stocks.length ? (
        <table className="w-full text-left text-sm">
          <thead className="bg-mist/70 text-ink/65">
            <tr>
              <th scope="col" className="px-4 py-3">Stock</th>
              <th scope="col" className="px-2 py-3 text-right">Price</th>
              <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">Volume</th>
              <th scope="col" className="px-4 py-3 text-right">Move</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {stocks.map((stock) => (
              <tr key={stock.symbol}>
                <th scope="row" className="px-4 py-3">
                  <Link
                    className="break-all font-semibold text-cobalt hover:underline"
                    to={`/stocks/${encodeURIComponent(stock.symbol)}?exchange=NSE`}
                    state={{ name: stock.name }}
                  >
                    {stock.symbol}
                  </Link>
                  <span className="block text-xs font-normal text-ink/65">{stock.name}</span>
                  {stock.price == null && <span className="block text-xs font-normal text-ink/65">Quote unavailable</span>}
                </th>
                <td className="px-2 py-3 text-right tabular-nums">{stock.price == null ? '—' : priceFormat.format(stock.price)}</td>
                <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell">{stock.volume == null ? '—' : volumeFormat.format(stock.volume)}</td>
                <td className="px-4 py-3 text-right"><Move value={stock.change_percent} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="p-5 text-sm text-ink/65">No stocks match this filter.</p>}
    </section>
  )
}

export default function MarketSectors({ sectors, selectedName, onSelect }) {
  const selectedSector = sectors.find((sector) => sector.name === selectedName)
  const orderedSectors = [...sectors].sort((first, second) => {
    if (first.name === 'Unclassified') return 1
    if (second.name === 'Unclassified') return -1
    const firstComplete = first.priced_count === first.stock_count
    const secondComplete = second.priced_count === second.stock_count
    if (firstComplete !== secondComplete) return firstComplete ? -1 : 1
    return (second.average_change ?? -Infinity) - (first.average_change ?? -Infinity)
      || first.name.localeCompare(second.name)
  })
  const fullyCovered = orderedSectors.filter((sector) =>
    sector.name !== 'Unclassified' && sector.priced_count === sector.stock_count && Number.isFinite(sector.average_change),
  )
  const leader = fullyCovered.find((sector) => sector.average_change > 0)
  const laggard = [...fullyCovered].reverse().find((sector) => sector.average_change < 0)

  if (!sectors.length) {
    return <p className="surface p-5 text-sm text-ink/65">Sector data is unavailable for this snapshot.</p>
  }

  return (
    <div className="space-y-4">
      {!selectedSector && (leader || laggard) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {[[leader, 'Leading sector', 'arrowUp'], [laggard, 'Lagging sector', 'arrowDown']].map(([sector, label, icon]) =>
            sector && (
              <button
                key={label}
                type="button"
                onClick={() => onSelect(sector.name)}
                className="surface flex items-center justify-between gap-3 p-4 text-left transition hover:border-cobalt/30 hover:bg-lavender/20 sm:p-5"
              >
                <span className="min-w-0">
                  <span className="eyebrow flex items-center gap-1.5"><Icon name={icon} className="h-4 w-4" />{label}</span>
                  <span className="mt-1 block font-black">{sector.name}</span>
                </span>
                <Move value={sector.average_change} />
              </button>
            ),
          )}
        </div>
      )}
      <div className={`grid items-start gap-4 ${selectedSector ? 'lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]' : ''}`}>
      <section className={`surface overflow-hidden ${selectedSector ? 'hidden lg:block' : ''}`}>
        <header className="border-b border-ink/10 p-4 sm:p-5">
          <h2 className="text-xl font-black">Nifty 500 sectors</h2>
          <p className="mt-1 text-sm text-ink/65">
            Each move is the simple average of the Nifty 500 stocks in that group with a valid quote, measured from the previous close.
          </p>
          <p className="mt-2 text-xs text-ink/65">Leading and lagging sectors require full quote coverage. Groups with missing quotes appear below fully covered groups.</p>
        </header>
        {selectedName && !selectedSector && <p className="px-4 pt-3 text-sm text-ink/65">That sector is unavailable in this snapshot.</p>}
        <ul className="divide-y divide-ink/10">
          {orderedSectors.map((sector) => (
            <li key={sector.name}>
              <button
                type="button"
                onClick={() => onSelect(sector.name)}
                aria-pressed={sector.name === selectedName}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition hover:bg-mist focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-cobalt aria-pressed:bg-lavender/40 sm:px-5"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{sector.name}</span>
                  <span className="mt-0.5 block text-xs text-ink/65">
                    {sector.advances} up · {sector.declines} down · {sector.priced_count}/{sector.stock_count} priced
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  <Move value={sector.average_change} />
                  <Icon name="chevron" className="h-4 w-4 text-ink/40" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {selectedSector && <SectorStocks key={selectedSector.name} sector={selectedSector} onBack={() => onSelect('')} />}
      </div>
    </div>
  )
}
