import { Link } from 'react-router-dom'
import DataSourceIndicator from '../DataSourceIndicator'
import TradeButtons from '../dashboard/TradeButtons'

const regimeStyles = {
  High: 'bg-coral/10 text-coral',
  Elevated: 'bg-amber-100 text-amber-700',
  Moderate: 'bg-sky text-cobalt',
  Calm: 'bg-emerald-50 text-emerald-700',
}

const regimePlain = {
  High: 'Expect larger swings this week',
  Elevated: 'Above-average movement expected',
  Moderate: 'Normal movement expected',
  Calm: 'Very quiet period expected',
}

export default function ForecastCard({ forecast }) {
  const regimeStyle = regimeStyles[forecast.regime] || 'bg-mist text-ink/60'
  const trend = forecast.volChangePct == null
    ? { label: 'Recent comparison unavailable', icon: '—', tone: 'text-ink/45' }
    : forecast.volChangePct < -10
      ? { label: 'Calming down', icon: '↓', tone: 'text-emerald-600' }
      : forecast.volChangePct > 10
        ? { label: 'Heating up', icon: '↑', tone: 'text-coral' }
        : { label: 'Holding steady', icon: '→', tone: 'text-ink/60' }

  return (
    <article className="surface overflow-hidden"><Link
      to={`/recommendations?symbol=${encodeURIComponent(forecast.symbol)}`}
      className="group flex flex-col bg-white p-5 transition hover:bg-slate-50"
    >
      {/* Top row: symbol + regime badge */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-black tracking-[-.01em] group-hover:text-cobalt">{forecast.symbol}</p>
            {forecast.universeTier === 2 && (
              <span
                title={forecast.caveat || 'Lower-confidence: not in training set'}
                className="cursor-help rounded bg-amber-50 px-1.5 py-0.5 text-[8px] font-black uppercase text-amber-700"
              >
                Lower confidence
              </span>
            )}
            {forecast.sessionsBehind > 0 && (
              <span className="rounded bg-coral/10 px-1.5 py-0.5 text-[8px] font-black text-coral">
                {forecast.sessionsBehind}d stale
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[10px] text-ink/35">{forecast.asOfDate || 'Latest panel'}</p>
        </div>
        <DataSourceIndicator source="model" label={false} />
      </div>

      {/* Main number: 5-day swing is the hero */}
      <div className="mt-4">
        <p className="text-[10px] font-semibold text-ink/35">Expected price swing (5 days)</p>
        <p className="mt-0.5 text-3xl font-black tracking-[-.05em] tabular-nums">
          {forecast.expectedMove5dPct != null ? `±${forecast.expectedMove5dPct.toFixed(1)}%` : '-'}
        </p>
        <p className="mt-0.5 text-[10px] font-semibold text-ink/40">Magnitude only · up or down</p>
      </div>

      {/* Regime badge + plain description */}
      <div className="mt-3 flex items-center gap-2">
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wide ${regimeStyle}`}>
          {forecast.regime}
        </span>
        <span className="text-[10px] font-semibold text-ink/50">
          {regimePlain[forecast.regime] || ''}
        </span>
      </div>

      {/* Summary cards stay qualitative; raw volatility metrics live in details. */}
      <div className="mt-auto flex items-center justify-between border-t border-ink/[.06] pt-4 text-[10px]">
        <span className="font-semibold text-ink/40">Compared with recent movement</span>
        <span className={`font-black ${trend.tone}`}>{trend.icon} {trend.label}</span>
      </div>
    </Link><div className="border-t border-ink/[.06] px-5 py-3"><TradeButtons symbol={forecast.symbol} /></div></article>
  )
}
