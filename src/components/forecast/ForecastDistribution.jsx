import { Activity, AlertTriangle, CloudSun, Flame, Moon, Target, Wind } from 'lucide-react'
import { normalizeQuantiles } from '../../lib/predictionsApi'

// Plain-English scenario labels replacing q05/q10/etc
const SCENARIO_LABELS = {
  '0.05': { label: 'Very calm', icon: Moon, iconClass: 'text-emerald-600', note: 'Best-case week - almost no movement' },
  '0.10': { label: 'Calm', icon: Wind, iconClass: 'text-emerald-500', note: 'Bottom of likely range (80% band low)' },
  '0.25': { label: 'Quiet', icon: CloudSun, iconClass: 'text-sky-600', note: '' },
  '0.50': { label: 'Most likely', icon: Target, iconClass: 'text-cobalt', note: 'Median - the model\'s single best guess' },
  '0.75': { label: 'Busy', icon: Activity, iconClass: 'text-amber-600', note: '' },
  '0.90': { label: 'Turbulent', icon: AlertTriangle, iconClass: 'text-amber-600', note: 'Top of likely range (80% band high)' },
  '0.95': { label: 'Very turbulent', icon: Flame, iconClass: 'text-coral', note: 'Worst-case week - high movement' },
}

export default function ForecastDistribution({ quantiles, horizonDays = 5 }) {
  const bands = normalizeQuantiles(quantiles, horizonDays)
  if (!bands.length) {
    return <p className="text-xs font-semibold text-ink/35">Scenario breakdown unavailable for this stock.</p>
  }

  const maxPct = Math.max(...bands.map((item) => item.pct), 1)

  return (
    <div className="space-y-3">
      {bands.map((band) => {
        const isMedian = band.key === '0.50'
        const is80Edge = band.key === '0.10' || band.key === '0.90'
        const widthPct = Math.min(100, Math.max(8, (band.pct / maxPct) * 100))
        const meta = SCENARIO_LABELS[band.key] || { label: band.label, icon: null, iconClass: '', note: '' }
        const IconComp = meta.icon
        return (
          <div key={band.key}>
            <div className="grid grid-cols-[6px_1fr_80px] items-center gap-3">
              {/* Colour dot */}
              <span className={`h-2 w-2 rounded-full ${isMedian ? 'bg-cobalt' : is80Edge ? 'bg-cobalt/40' : 'bg-ink/15'}`} />

              {/* Label + bar */}
              <div>
                <div className="mb-1 flex items-center gap-1.5">
                  {IconComp && <IconComp className={`h-3.5 w-3.5 shrink-0 ${meta.iconClass}`} />}
                  <span className={`text-[10px] font-black ${isMedian ? 'text-cobalt' : 'text-ink/55'}`}>{meta.label}</span>
                  {is80Edge && (
                    <span className="rounded-full bg-cobalt/10 px-1.5 py-0.5 text-[8px] font-black text-cobalt">80% band</span>
                  )}
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-mist">
                  <div
                    className={`h-full rounded-full ${isMedian ? 'bg-cobalt' : is80Edge ? 'bg-cobalt/50' : 'bg-ink/20'}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>

              {/* Value */}
              <div className="text-right">
                <span className={`text-[11px] font-black tabular-nums ${isMedian ? 'text-cobalt' : 'text-ink/70'}`}>
                  ±{band.move5dPct.toFixed(1)}%
                </span>
                <p className="text-[9px] text-ink/30">5-day swing</p>
              </div>
            </div>
            {meta.note && (
              <p className="ml-5 mt-0.5 text-[9px] font-semibold text-ink/35">{meta.note}</p>
            )}
          </div>
        )
      })}
      <p className="mt-2 text-[9px] font-semibold text-ink/30">
        ± figures = implied 5-day price swing. Up <em>or</em> down - no direction predicted.
      </p>
    </div>
  )
}
