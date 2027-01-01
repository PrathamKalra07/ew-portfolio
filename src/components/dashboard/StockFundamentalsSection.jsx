import { useEffect, useState } from 'react'
import { Building2, Calendar, TrendingDown, TrendingUp } from 'lucide-react'
import { getStockCompanyStats, getStockFundamentals } from '../../lib/upstoxRest'
import DataSourceIndicator from '../DataSourceIndicator'
import StockCompanySnapshot from './StockCompanySnapshot'

const RATIO_GUIDE = {
  'P/E': {
    title: 'Price to Earnings (P/E)',
    help: 'How much you pay for ₹1 of annual profit. Lower than sector can mean cheaper.',
    preferLower: true,
  },
  'P/B': {
    title: 'Price to Book (P/B)',
    help: 'Share price compared to net asset value. Lower can mean better value.',
    preferLower: true,
  },
  ROE: {
    title: 'Return on Equity (ROE)',
    help: 'How efficiently the company turns shareholders’ money into profit. Higher is better.',
    preferLower: false,
  },
  ROCE: {
    title: 'Return on Capital (ROCE)',
    help: 'Profit generated on all capital (equity + debt). Above 15% is generally strong.',
    preferLower: false,
  },
  ROA: {
    title: 'Return on Assets (ROA)',
    help: 'How well the company uses its assets to earn profit. Higher is better.',
    preferLower: false,
  },
  'EV/EBITDA': {
    title: 'EV / EBITDA',
    help: 'Total business value divided by operating cash profit. Lower often means cheaper.',
    preferLower: true,
  },
  'Quick Ratio': {
    title: 'Quick Ratio',
    help: 'Cash & quick assets vs short-term bills. Above 1.0 means comfortable liquidity.',
    preferLower: false,
  },
}

const crFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const decFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

function formatRatioVal(value, unit) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  return `${decFmt.format(Number(value))}${unit || ''}`
}

function ratioVerdict(ratio) {
  const c = Number(ratio.company_value)
  const s = Number(ratio.sector_value)
  if (!Number.isFinite(c) || !Number.isFinite(s) || s === 0) return null
  const guide = RATIO_GUIDE[ratio.name]
  if (!guide) return null
  const better = guide.preferLower ? c < s : c > s
  if (ratio.name === 'Quick Ratio') {
    return c >= 1
      ? { text: 'Healthy (>1.0)', cls: 'bg-emerald-50 text-emerald-700' }
      : { text: 'Tight (<1.0)', cls: 'bg-amber-50 text-amber-700' }
  }
  return better
    ? { text: guide.preferLower ? 'Cheaper than sector' : 'Stronger than sector', cls: 'bg-emerald-50 text-emerald-700' }
    : { text: guide.preferLower ? 'Pricier than sector' : 'Below sector avg', cls: 'bg-amber-50 text-amber-700' }
}

export default function StockFundamentalsSection({ symbol, exchange = 'NSE', instrumentKey }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [snapshot, setSnapshot] = useState({ loading: true })
  const [statementView, setStatementView] = useState('quarterly')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getStockFundamentals(symbol, exchange)
      .then((res) => { if (active) setData(res) })
      .catch((err) => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [symbol, exchange])

  const isin = instrumentKey?.startsWith(`${exchange}_EQ|`) ? instrumentKey.split('|')[1]
    : exchange === 'NSE' ? data?.isin : undefined
  const readyForSnapshot = Boolean(isin) || !loading
  useEffect(() => {
    if (!readyForSnapshot) return undefined
    let active = true
    setSnapshot({ loading: true })
    getStockCompanyStats(symbol, exchange, isin)
      .then(stats => { if (active) setSnapshot({ stats }) })
      .catch(() => { if (active) setSnapshot({ failed: true }) })
    return () => { active = false }
  }, [symbol, exchange, isin, readyForSnapshot])

  const ratios = Array.isArray(data?.ratios) ? data.ratios : []
  const quarterly = Array.isArray(data?.quarterly) ? data.quarterly : []
  const annual = Array.isArray(data?.annual) ? data.annual : []
  const actions = Array.isArray(data?.corporate_actions) ? data.corporate_actions : []
  const activeRows = (statementView === 'quarterly' && quarterly.length) || !annual.length ? quarterly : annual
  const maxRev = Math.max(...activeRows.map((r) => Number(r.revenue) || 0), 1)

  return (
    <section className="space-y-4">
      <div className="surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/[.07] px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <p className="eyebrow">Business health &amp; valuation</p>
              <DataSourceIndicator source="lambda" />
              {data?.sector && (
                <span className="inline-flex items-center gap-1 rounded-full bg-cobalt/10 px-2.5 py-0.5 text-[9px] font-black text-cobalt">
                  <Building2 className="h-3 w-3" />
                  {data.sector}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-lg font-black">{symbol} fundamentals &amp; earnings history</h2>
          </div>
          {isin && <span className="text-[10px] font-bold text-ink/35">ISIN {isin}</span>}
        </div>

        <StockCompanySnapshot {...snapshot} financialsLoading={loading} quarterly={quarterly} units={data?.units_in} />
        {loading && <p role="status" className="px-5 py-4 text-xs text-ink/65">Loading ratios and financial history…</p>}
        {!loading && (error || !data) && (
          <p role="status" className="px-5 py-4 text-xs text-ink/65">{error || `Financial history is unavailable for ${symbol}.`}</p>
        )}

        {/* Key Ratios Grid */}
        {ratios.length > 0 && (
          <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
            {ratios.map((r) => {
              const guide = RATIO_GUIDE[r.name] || { title: r.name, help: 'Company ratio vs sector average.' }
              const verdict = ratioVerdict(r)
              return (
                <div key={r.name} className="flex flex-col justify-between rounded-2xl border border-ink/[.07] bg-cream/60 p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[10px] font-black uppercase tracking-wider text-ink/50">{guide.title}</p>
                      {verdict && (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black ${verdict.cls}`}>
                          {verdict.text}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-2xl font-black tabular-nums">{formatRatioVal(r.company_value, r.unit)}</p>
                    <p className="mt-0.5 text-[10px] font-semibold text-ink/40">
                      Sector avg: <strong className="text-ink/65">{formatRatioVal(r.sector_value, r.unit)}</strong>
                    </p>
                  </div>
                  <p className="mt-3 text-[11px] leading-4 text-ink/55">{guide.help}</p>
                </div>
              )
            })}
          </div>
        )}

        {/* Financial History: Quarterly vs Annual */}
        {(quarterly.length > 0 || annual.length > 0) && (
          <div className="border-t border-ink/[.07] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Historical financials ({data.units_in || 'crore'} ₹)</p>
                <p className="mt-1 text-xs text-ink/45">
                  See whether sales and net profit are growing over time.
                </p>
              </div>
              {quarterly.length > 0 && annual.length > 0 && (
                <div className="flex rounded-xl bg-mist p-1">
                  {[
                    ['quarterly', 'Quarterly'],
                    ['annual', 'Annual'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatementView(key)}
                      className={`rounded-lg px-3.5 py-1.5 text-[10px] font-black ${statementView === key ? 'bg-white text-cobalt shadow-sm' : 'text-ink/45 hover:text-ink'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {activeRows.map((row) => {
                const rev = Number(row.revenue)
                const np = Number(row.net_profit)
                const revWidth = Number.isFinite(rev) ? Math.max(8, (rev / maxRev) * 100) : 0
                const npChg = row.net_profit_change_pct
                return (
                  <div key={row.period} className="rounded-2xl border border-ink/[.07] bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-cobalt">{row.period}</span>
                      {npChg != null && (
                        <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[9px] font-black ${npChg >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-coral/10 text-coral'}`}>
                          {npChg >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                          {npChg >= 0 ? '+' : ''}{decFmt.format(npChg)}% profit
                        </span>
                      )}
                    </div>
                    <div className="mt-3 space-y-2">
                      <div>
                        <div className="flex justify-between text-[10px] font-semibold text-ink/45">
                          <span>Revenue</span>
                          <span className="font-black text-ink tabular-nums">{Number.isFinite(rev) ? `₹${crFmt.format(rev)} Cr` : '—'}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-mist">
                          <div className="h-full rounded-full bg-cobalt/70" style={{ width: `${revWidth}%` }} />
                        </div>
                      </div>
                      <div className="flex justify-between text-[10px] font-semibold text-ink/45">
                        <span>Net profit</span>
                        <span className={`font-black tabular-nums ${Number.isFinite(np) && np < 0 ? 'text-coral' : 'text-emerald-700'}`}>
                          {Number.isFinite(np) ? `₹${crFmt.format(np)} Cr` : '—'}
                        </span>
                      </div>
                      {row.opm_pct != null && (
                        <div className="flex justify-between text-[10px] font-semibold text-ink/40">
                          <span>Operating margin</span>
                          <span className="font-bold text-ink/65 tabular-nums">{decFmt.format(row.opm_pct)}%</span>
                        </div>
                      )}
                      {row.eps != null && (
                        <div className="flex justify-between text-[10px] font-semibold text-ink/40">
                          <span>EPS (Basic)</span>
                          <span className="font-bold text-ink/65 tabular-nums">₹{decFmt.format(row.eps)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Corporate Actions + Company Profile */}
        {(actions.length > 0 || data?.company_profile) && (
          <div className="grid gap-4 border-t border-ink/[.07] bg-cream/40 p-5 sm:p-6 lg:grid-cols-2">
            {actions.length > 0 && (
              <div>
                <p className="eyebrow">Recent corporate actions</p>
                <div className="mt-3 space-y-2">
                  {actions.slice(0, 4).map((act, idx) => (
                    <div key={`${act.name}-${act.ex_date}-${idx}`} className="flex items-center justify-between gap-3 rounded-xl border border-ink/[.07] bg-white px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-cobalt" />
                        <span className="font-black">{act.name}</span>
                        {act.details && <span className="hidden text-ink/45 sm:inline">· {act.details}</span>}
                      </div>
                      <span className="shrink-0 font-bold text-ink/55">{act.ex_date || '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {data?.company_profile && (
              <div>
                <p className="eyebrow">What {symbol} does</p>
                <p className="mt-3 text-xs leading-6 text-ink/65">{data.company_profile}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
