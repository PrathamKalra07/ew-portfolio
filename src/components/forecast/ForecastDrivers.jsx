import { ChevronDown } from 'lucide-react'

function signedImpact(value) {
  if (Math.abs(value) < 0.05) return '0.0 pp'
  return `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(1)} pp`
}

function impactTone(value) {
  if (Math.abs(value) < 0.05) return 'text-ink/50'
  return value > 0 ? 'text-coral' : 'text-emerald-700'
}

export default function ForecastDrivers({ attribution }) {
  return (
    <div className="mt-3">
      {!attribution ? (
        <p className="mt-2 text-sm text-ink/55">A factor breakdown is unavailable for this forecast.</p>
      ) : (
        <>
          <p className="mt-2 max-w-3xl text-xs leading-5 text-ink/60">
            The inputs moved the model from <strong>{attribution.baseVolPct.toFixed(1)}%</strong> to{' '}
            <strong>{attribution.forecastVolPct.toFixed(1)}%</strong> annualized volatility.
            Share measures how much influence each factor had. Net effect shows how much it raised or lowered the median in percentage points.
          </p>
          <div aria-hidden="true" className="mt-3 grid grid-cols-[minmax(0,1fr)_3.75rem_4.5rem_1rem] gap-2 px-3 text-right text-xs font-semibold text-ink/65">
            <span />
            <span>Share</span>
            <span>Net effect</span>
          </div>
          <div className="ai-highlight mt-1 divide-y divide-ink/[.08] overflow-hidden rounded-xl border border-ink/[.08]">
            {attribution.groups.map((group) => (
              <details key={group.label} className="group/factor">
                <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_3.75rem_4.5rem_1rem] items-center gap-2 px-3 py-2.5 text-xs hover:bg-mist/60 focus-visible:outline focus-visible:outline-cobalt [&::-webkit-details-marker]:hidden">
                  <span className="font-bold">{group.label}</span>
                  <span title="Share of total influence" className="text-right tabular-nums text-ink/65">{group.sharePct.toFixed(1)}%</span>
                  <span title="Net contribution to forecast volatility" className={`text-right font-bold tabular-nums ${impactTone(group.impactPp)}`}>{signedImpact(group.impactPp)}</span>
                  <ChevronDown aria-hidden="true" className="h-4 w-4 text-ink/45 transition-transform group-open/factor:rotate-180" />
                </summary>
                <ul className="space-y-2 border-t border-ink/[.06] bg-mist/40 px-3 py-2.5 sm:px-4">
                  {group.factors.map((factor) => (
                  <li key={factor.key} className="grid grid-cols-[minmax(0,1fr)_3.75rem_4.5rem_1rem] items-center gap-2 text-xs">
                      <span>{factor.label}</span>
                      <span className="text-right tabular-nums text-ink/65">{factor.sharePct.toFixed(1)}%</span>
                      <span className={`text-right tabular-nums ${impactTone(factor.impactPp)}`}>{signedImpact(factor.impactPp)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-ink/65">The volatility model uses price, market, volume and calendar data.</p>
        </>
      )}
    </div>
  )
}
