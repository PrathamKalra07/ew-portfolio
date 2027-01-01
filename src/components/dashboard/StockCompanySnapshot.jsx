const money = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const crore = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const counts = new Intl.NumberFormat('en-IN')
const dates = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function finite(value) {
  return (typeof value === 'number' || typeof value === 'string' && value.trim()) && Number.isFinite(Number(value))
    ? Number(value) : null
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) ? dates.format(date) : ''
}

function trailingFinancials(quarters, units) {
  if (!/^crores?$/i.test(String(units || ''))) return {}
  const four = quarters.map((row) => {
    const [, month, year] = /^([a-z]{3})\s+(\d{4})$/i.exec(String(row?.period ?? '').trim()) || []
    const monthIndex = months.indexOf(month?.toLowerCase())
    return monthIndex < 0 ? null : { ...row, index: Number(year) * 12 + monthIndex }
  }).filter(Boolean).sort((a, b) => b.index - a.index).slice(0, 4)
  if (four.length !== 4 || four.some((row, i) => row.index !== four[0].index - i * 3)) return {}
  function sum(field) {
    const values = four.map(row => finite(row[field]))
    return values.some(value => value == null) ? null : values.reduce((total, value) => total + value, 0)
  }
  return { revenue: sum('revenue'), profit: sum('net_profit'), period: four[0].period }
}

const rupees = (value) => value == null ? null : `₹${money.format(value)}`
const inCrore = (value) => value == null ? null : `₹${crore.format(value)} cr`
const percent = (value) => value == null ? null : `${money.format(value)}%`

export default function StockCompanySnapshot({ stats, loading, failed, financialsLoading, quarterly, units }) {
  const capDate = formatDate(stats?.market_cap_as_of)
  const lastDividend = formatDate(stats?.last_dividend_date)
  const yieldPct = finite(stats?.dividend_yield_pct)
  const cash = finite(stats?.dividends_per_share_12m)
  const issueSize = finite(stats?.issue_size)
  const { revenue, profit, period } = trailingFinancials(quarterly, units)
  const metrics = [
    { label: 'Market cap', value: inCrore(finite(stats?.market_cap_crore)), detail: capDate && `NSE close on ${capDate}` },
    { label: 'Dividend yield', value: percent(yieldPct), detail: cash != null && yieldPct != null
      ? `${rupees(cash)} per share over 12 months ÷ NSE close` : stats?.dividend_yield_status === 'share_adjustment_required'
        ? 'Past payouts need a split or bonus adjustment' : 'Needs 12 months of usable payouts and an NSE close' },
    { label: 'Last cash dividend', value: rupees(finite(stats?.last_dividend_per_share)), detail: lastDividend && `Per share · ex-date ${lastDividend}` },
    { label: 'Face value', value: rupees(finite(stats?.face_value)), detail: issueSize != null ? `${counts.format(issueSize)} shares in NSE issue size` : 'Per share, as reported by NSE' },
    { label: 'Revenue · last 4 quarters', value: inCrore(revenue), detail: period && `Through ${period}`, financial: true },
    { label: 'Net profit · last 4 quarters', value: inCrore(profit), detail: period && `Through ${period}`, financial: true },
  ]

  return (
    <section className="border-b border-ink/10 px-5 py-5 sm:px-6" aria-labelledby="company-snapshot">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="company-snapshot" className="text-sm font-black">Company snapshot</h3>
        <p className="text-xs font-medium text-ink/60">NSE market data and Upstox financials</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-6">
        {metrics.map(({ label, value, detail, financial }) => {
          const pending = financial ? financialsLoading : loading
          return (
            <div key={label} className="min-w-0 rounded-xl border border-ink/10 bg-white px-3 py-3 sm:px-4">
              <dt className="text-xs font-semibold text-ink/70">{label}</dt>
              <dd className="mt-1 break-words text-lg font-black tracking-tight tabular-nums sm:text-xl">{value ?? (pending ? '…' : '—')}</dd>
              {detail && !pending && <dd className="mt-1 text-[11px] leading-4 text-ink/65">{detail}</dd>}
            </div>
          )
        })}
      </dl>
      {failed && <p role="status" className="mt-3 text-xs text-ink/65">Market cap and dividend data are temporarily unavailable.</p>}
    </section>
  )
}
