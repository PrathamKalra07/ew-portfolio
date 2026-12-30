import { useState } from 'react'
import { Activity, ChevronDown, CircleHelp } from 'lucide-react'
import ForecastDirection from './ForecastDirection'
import ForecastDistribution from './ForecastDistribution'
import ForecastDrivers from './ForecastDrivers'
import ForecastGuideModal from './ForecastGuideModal'
import ForecastProsCons from './ForecastProsCons'

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const percent = (value) => value == null ? '—' : `${value.toFixed(1)}%`
const regimeStyle = {
  Calm: 'bg-emerald-50 text-emerald-800',
  Moderate: 'bg-lavender text-cobalt',
  Elevated: 'bg-amber-50 text-amber-800',
  High: 'bg-rose-50 text-rose-800',
}

function ForecastSummary({ forecast }) {
  const { predictedVolPct, currentVolPct, expectedMove5dPct, horizonDays, direction } = forecast
  const hasDirection = direction?.status === 'available'
  const recentVol = currentVolPct != null ? percent(currentVolPct) : null
  const forecastVol = percent(predictedVolPct)
  const newsEffect = hasDirection ? direction.newsEffectPp : null
  const newsEffectLabel = newsEffect == null ? null : Math.abs(newsEffect).toFixed(1)
  if (predictedVolPct == null && expectedMove5dPct == null && !hasDirection) return null

  return (
    <section className="ai-highlight rounded-none border-b border-cobalt/10 px-5 py-4 sm:px-7">
      <h3 className="text-sm font-black text-ink">What this forecast means</h3>
      <p className="mt-1.5 max-w-4xl text-sm leading-6 text-ink/75">
        {predictedVolPct != null && (
          <>
            The model estimates <strong>{forecastVol} annualized volatility</strong>
            {recentVol && (forecastVol === recentVol ? ', in line with the past 20 trading sessions' : ` versus ${recentVol} observed over the past 20 trading sessions`)}.{' '}
          </>
        )}
        {expectedMove5dPct != null && (
          <>The approximate swing scale is <strong>±{percent(expectedMove5dPct)}</strong> over {horizonDays} trading sessions. Actual moves can be larger.{' '}</>
        )}
        {hasDirection ? (
          <>
            The direction model estimates a <strong>{percent(direction.upPct)} chance of closing higher</strong> than the reference close after {horizonDays} trading sessions.{' '}
            {newsEffectLabel != null && (
              newsEffectLabel === '0.0'
                ? 'News made no visible difference at this precision.'
                : `Including news ${newsEffect > 0 ? 'raised' : 'lowered'} that estimate by ${newsEffectLabel} percentage points.`
            )}
          </>
        ) : 'A direction estimate is unavailable for this forecast.'}
      </p>
    </section>
  )
}

export default function ForecastDetailPanel({ forecast, action }) {
  const [guideOpen, setGuideOpen] = useState(false)
  if (!forecast) return null

  const { symbol, horizonDays, asOfDate, band80, predictedVolPct, currentVolPct, regime } = forecast
  const sessionLabel = `${horizonDays}-session`
  const candleDate = asOfDate && new Date(asOfDate)
  const formattedDate = candleDate && Number.isFinite(candleDate.getTime()) ? dateFormat.format(candleDate) : asOfDate

  return (
    <section className="ai-surface overflow-hidden rounded-3xl shadow-soft">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/[.07] px-5 py-5 sm:px-7">
        <div>
          <h2 className="text-xl font-black tracking-tight sm:text-2xl">{symbol} {sessionLabel} forecast</h2>
          {formattedDate && <p className="mt-1.5 text-sm text-ink/65">Based on candles through {formattedDate}</p>}
          {forecast.sessionsBehind > 0 && (
            <p className="mt-2 text-xs font-semibold text-amber-800">
              Price inputs are {forecast.sessionsBehind} trading {forecast.sessionsBehind === 1 ? 'session' : 'sessions'} behind.
            </p>
          )}
          {forecast.universeTier === 2 && forecast.caveat && (
            <p className="mt-2 text-xs font-semibold text-amber-800">{forecast.caveat}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {action}
          <button type="button" className="inline-flex items-center gap-1.5 text-sm font-semibold text-cobalt hover:underline" onClick={() => setGuideOpen(true)}>
            <CircleHelp className="h-4 w-4" aria-hidden="true" />
            How to read this
          </button>
        </div>
      </header>

      <ForecastSummary forecast={forecast} />
      <ForecastProsCons forecast={forecast} />
      <div className="grid gap-4 p-4 sm:p-6 xl:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-ink/10 bg-white">
          <div className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-black">
                <Activity className="h-5 w-5 text-cobalt" aria-hidden="true" /> Volatility
              </h3>
              {regimeStyle[regime] && (
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${regimeStyle[regime]}`}>{regime} volatility</span>
              )}
            </div>
            <p className="mt-2 text-sm text-ink/65">How much might daily returns vary?</p>
            <dl className="mt-5 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-sm font-semibold text-ink/70">Median forecast, annualized</dt>
                <dd className="mt-1 text-3xl font-black tracking-tight text-cobalt tabular-nums sm:text-4xl">
                  {predictedVolPct == null ? '—' : <span className="ai-highlight inline-block px-1.5">{percent(predictedVolPct)}</span>}
                </dd>
              </div>
              {forecast.expectedMove5dPct != null && (
                <div>
                  <dt className="text-sm font-semibold text-ink/70">Approx. {sessionLabel} swing</dt>
                  <dd className="mt-1 text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
                    <span className="ai-highlight inline-block px-1.5">±{percent(forecast.expectedMove5dPct)}</span>
                  </dd>
                </div>
              )}
            </dl>
            <dl className="mt-4 grid grid-cols-2 gap-2">
              <div className={`rounded-xl p-3 ${band80 ? 'ai-highlight' : 'bg-mist/55'}`}>
                <dt className="text-xs font-semibold text-ink/70">Forecast volatility range</dt>
                <dd className="mt-1 text-base font-black tabular-nums">
                  {band80 ? `${percent(band80.lowPct)}–${percent(band80.highPct)}` : '—'}
                </dd>
                {band80 && <dd className="mt-1 text-xs text-ink/65">10th to 90th percentile, annualized</dd>}
              </div>
              <div className="rounded-xl bg-mist/55 p-3">
                <dt className="text-xs font-semibold text-ink/70">Observed volatility</dt>
                <dd className="mt-1 text-base font-black tabular-nums">{percent(currentVolPct)}</dd>
                <dd className="mt-1 text-xs text-ink/65">Past 20 sessions, annualized</dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-ink/[.08] px-4 sm:px-5">
            <details className="group py-3.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold hover:text-cobalt [&::-webkit-details-marker]:hidden">
                What drove the volatility forecast?
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ForecastDrivers attribution={forecast.attribution} />
            </details>
            <details className="group border-t border-ink/[.08] py-3.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold hover:text-cobalt [&::-webkit-details-marker]:hidden">
                View volatility percentiles
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ForecastDistribution quantileList={forecast.quantileList} />
              {forecast.dailySwingPct != null && (
                <p className="mt-3 text-xs leading-5 text-ink/65">
                  The median converts to about <strong>{percent(forecast.dailySwingPct)} daily volatility</strong> when divided by the square root of 252 trading sessions.
                </p>
              )}
            </details>
          </div>
        </section>

        <ForecastDirection direction={forecast.direction} referenceClose={forecast.close} horizonDays={horizonDays} />
      </div>
      <ForecastGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </section>
  )
}
