const moneyFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const timestampFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

export const missing = '—'
export const money = (value) => Number.isFinite(value) ? moneyFormat.format(value) : missing
export const pct = (value, digits = 1) => Number.isFinite(value) ? `${value.toFixed(digits)}%` : missing
export const signedMoney = (value) => value > 0 ? `+${money(value)}` : money(value)
export const changePct = (value) => value > 0 ? `+${pct(value)}` : pct(value)
export const snapshotTime = (value) => Number.isFinite(new Date(value || '').getTime()) ? `${timestampFormat.format(new Date(value))} IST` : 'Time unavailable'
export const sessionDate = (value) => value ? dateFormat.format(new Date(`${value}T12:00:00+05:30`)) : missing
export const moveTone = (value) => value < 0 ? 'text-rose-700' : value > 0 ? 'text-emerald-700' : 'text-ink'

export function WorkbenchNotice({ children }) {
  return <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">{children}</p>
}

export function Metric({ label, value, detail, tone = '' }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-white px-4 py-4 sm:px-5">
      <p className="text-xs font-semibold text-ink/65">{label}</p>
      <p className={`mt-2 break-words text-2xl font-black tracking-tight tabular-nums ${tone}`}>{value}</p>
      {detail && <p className="mt-1 text-xs leading-5 text-ink/65">{detail}</p>}
    </div>
  )
}
