import { useState } from 'react'

const number = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const time = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

function IndexMove({ value }) {
  if (!Number.isFinite(value)) return <span className="text-ink/55">Unavailable</span>

  const tone = value > 0 ? 'text-emerald-700' : value < 0 ? 'text-coral' : 'text-ink/70'
  return <span className={`font-bold tabular-nums ${tone}`}>{value > 0 ? '+' : ''}{number.format(value)}%</span>
}

export default function MarketIndices({ indices, selectedKey }) {
  const [sort, setSort] = useState('highest')
  const ranked = [...indices].sort((first, second) => {
    if (sort === 'name') return first.name.localeCompare(second.name)
    if (first.change_percent == null) return second.change_percent == null ? first.name.localeCompare(second.name) : 1
    if (second.change_percent == null) return -1
    return sort === 'lowest'
      ? first.change_percent - second.change_percent
      : second.change_percent - first.change_percent
  })

  if (!ranked.length) return <p className="surface p-5 text-sm text-ink/65">Index quotes are unavailable.</p>

  return (
    <section className="surface overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-black">Nifty sector indices</h2>
          <p className="mt-1 text-sm text-ink/65">Daily move from each index’s previous close.</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          Sort
          <select className="field w-auto" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="highest">Highest move</option>
            <option value="lowest">Lowest move</option>
            <option value="name">Index name</option>
          </select>
        </label>
      </header>
      <table className="w-full text-left text-sm">
        <thead className="bg-mist/70 text-ink/65">
          <tr>
            <th scope="col" className="px-4 py-3 sm:px-5">Index</th>
            <th scope="col" className="px-2 py-3 text-right">Level</th>
            <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">Previous close</th>
            <th scope="col" className="px-4 py-3 text-right sm:px-5">Day move</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink/10">
          {ranked.map((index) => {
            const stamp = index.timestamp ? new Date(index.timestamp) : null
            return (
              <tr key={index.instrument_key} className={selectedKey === index.instrument_key ? 'bg-lavender/35' : undefined}>
                <th scope="row" className="px-4 py-3 sm:px-5">
                  {index.name}
                  {stamp && !Number.isNaN(stamp.getTime()) && (
                    <time dateTime={stamp.toISOString()} className="mt-0.5 block text-xs font-normal text-ink/60">
                      {time.format(stamp)} IST
                    </time>
                  )}
                </th>
                <td className="px-2 py-3 text-right tabular-nums">{index.level == null ? '—' : number.format(index.level)}</td>
                <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell">{index.previous_close == null ? '—' : number.format(index.previous_close)}</td>
                <td className="px-4 py-3 text-right sm:px-5"><IndexMove value={index.change_percent} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
