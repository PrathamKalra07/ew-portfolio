import DataSourceIndicator from '../DataSourceIndicator'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const quoteTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

export default function StockQuoteHeader({ symbol, exchange, name, quote, updatedAt, live, loading, action, children }) {
  const change = quote?.changePercent
  const source = live ? 'fargate' : quote?.source === 'demo' ? 'demo' : quote ? 'lambda' : null

  return (
    <header className="surface overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 bg-gradient-to-br from-[#fbfaff] via-[#f4f4ff] to-[#eff7fa] px-5 py-5 sm:items-end sm:px-7 sm:py-7">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-cobalt/10 px-2 py-1 text-[10px] font-black text-cobalt">{exchange}</span>
            {source && <DataSourceIndicator source={source} />}
          </div>
          <h1 className="mt-2 break-words text-4xl font-black tracking-[-.05em] sm:text-5xl">{symbol}</h1>
          <p className="mt-1 text-sm font-semibold text-ink/65">{quote?.name || name || `${exchange} equity`}</p>
        </div>
        <div className="min-w-0 sm:text-right">
          <p className="text-xs font-semibold text-ink/65">Last traded price</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:justify-end">
            <p className="text-3xl font-black tracking-tight tabular-nums">{quote?.price != null ? money.format(quote.price) : '—'}</p>
            {change != null && (
              <p className={`text-sm font-bold tabular-nums ${change > 0 ? 'text-emerald-700' : change < 0 ? 'text-rose-700' : 'text-ink/65'}`}>
                {change > 0 ? '+' : ''}{number.format(change)}%
              </p>
            )}
          </div>
          <p className="mt-1 text-xs text-ink/65">
            {updatedAt ? <time dateTime={updatedAt.toISOString()}>Updated {quoteTime.format(updatedAt)} IST</time>
              : quote ? 'Quote time unavailable' : loading ? 'Loading quote…' : 'Quote unavailable'}
          </p>
          {action && <div className="mt-3 flex sm:justify-end">{action}</div>}
        </div>
      </div>
      {children}
    </header>
  )
}
