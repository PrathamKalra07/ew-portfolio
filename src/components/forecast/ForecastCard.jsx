import { Activity, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { stockForecastPath } from '../../lib/stockRoutes'
import TradeButtons from '../dashboard/TradeButtons'

const regimeStyles = {
  High: 'bg-rose-50 text-rose-800',
  Elevated: 'bg-amber-50 text-amber-800',
  Moderate: 'bg-lavender text-cobalt',
  Calm: 'bg-emerald-50 text-emerald-800',
}

const percent = (value) => value == null ? '—' : `${value.toFixed(1)}%`

export default function ForecastCard({ forecast, showTrade = true }) {
  const { symbol, regime, direction, expectedMove5dPct, predictedVolPct } = forecast
  const hasDirection = direction?.status === 'available'
  const preview = direction?.forecastKind === 'manual_preview'

  return (
    <article className="surface flex min-w-0 flex-col overflow-hidden">
      <Link
        to={stockForecastPath(symbol)}
        className="group flex flex-1 flex-col gap-3 bg-white p-4 transition hover:bg-slate-50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-cobalt"
      >
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="break-all text-sm font-black group-hover:text-cobalt">{symbol}</h3>
            {forecast.universeTier === 2 && (
              <span title={forecast.caveat} className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Outside reference set
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-ink/65">
            {forecast.asOfDate ? `Candles through ${forecast.asOfDate}` : 'Latest forecast'}
            {forecast.sessionsBehind > 0 && ` · ${forecast.sessionsBehind} ${forecast.sessionsBehind === 1 ? 'session' : 'sessions'} behind`}
          </p>
        </div>

        <div className={`rounded-xl border border-ink/[.07] p-3 ${predictedVolPct != null ? 'ai-highlight' : 'bg-mist/40'}`}>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold">
              <Activity className="h-4 w-4 text-cobalt" aria-hidden="true" /> Volatility
            </h4>
            {regimeStyles[regime] && <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${regimeStyles[regime]}`}>{regime}</span>}
          </div>
          <dl className="mt-2.5 grid grid-cols-2 gap-2">
            <div>
              <dt className="text-xs text-ink/70">Approx. swing</dt>
              <dd className="mt-0.5 text-lg font-black tabular-nums">
                {expectedMove5dPct == null ? '—' : `±${percent(expectedMove5dPct)}`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink/70">Annualized median</dt>
              <dd className="mt-0.5 text-lg font-black tabular-nums">{percent(predictedVolPct)}</dd>
            </div>
          </dl>
        </div>

        <div className={`rounded-xl border border-ink/[.07] p-3 ${hasDirection ? 'ai-highlight' : 'bg-mist/40'}`}>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold">
              <ArrowUpRight className="h-4 w-4 text-teal-700" aria-hidden="true" /> Direction
            </h4>
            {hasDirection && (preview || direction.experimental) && (
              <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                {preview ? 'Experimental preview' : 'Experimental'}
              </span>
            )}
          </div>
          {hasDirection ? (
            <dl className="mt-2.5 grid grid-cols-2 gap-2">
              <div>
                <dt className="text-xs text-ink/70">Closes higher</dt>
                <dd className="mt-0.5 text-lg font-black text-teal-800 tabular-nums">{percent(direction.upPct)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/70">Closes flat or lower</dt>
                <dd className="mt-0.5 text-lg font-black tabular-nums">{percent(direction.flatOrLowerPct)}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2.5 text-xs leading-5 text-ink/65">
              {direction?.status === 'unavailable' ? 'Direction temporarily unavailable' : 'Direction forecast pending'}
            </p>
          )}
        </div>
      </Link>
      {showTrade && <div className="border-t border-ink/[.07] px-4 py-3"><TradeButtons symbol={symbol} /></div>}
    </article>
  )
}
