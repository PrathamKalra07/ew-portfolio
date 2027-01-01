import { useState } from 'react'
import { Activity, ChevronDown, CircleHelp, SlidersHorizontal } from 'lucide-react'
import ForecastDirection from './ForecastDirection'
import ForecastDistribution from './ForecastDistribution'
import ForecastDrivers from './ForecastDrivers'
import ForecastGuideModal from './ForecastGuideModal'
import ForecastProsCons from './ForecastProsCons'
import InfoTip from '../ui/InfoTip'

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const priceFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const percent = (value) => value == null ? '—' : `${value.toFixed(1)}%`
const regimeStyle = {
  Calm: 'bg-emerald-50 text-emerald-800',
  Moderate: 'bg-lavender text-cobalt',
  Elevated: 'bg-amber-50 text-amber-800',
  High: 'bg-rose-50 text-rose-800',
}

export default function ForecastDetailPanel({ forecast, action }) {
  const [guideOpen, setGuideOpen] = useState(false)
  if (!forecast) return null

  const { symbol, horizonDays, asOfDate, band80, predictedVolPct, currentVolPct, expectedMove5dPct, close, regime, direction } = forecast
  const sessionLabel = `${horizonDays}-session`
  const candleDate = asOfDate && new Date(asOfDate)
  const formattedDate = candleDate && Number.isFinite(candleDate.getTime()) ? dateFormat.format(candleDate) : asOfDate
  const priceBand = close != null && expectedMove5dPct != null
    ? `${priceFormat.format(close * (1 - expectedMove5dPct / 100))}–${priceFormat.format(close * (1 + expectedMove5dPct / 100))}`
    : null
  const hasDirection = direction?.status === 'available'

  return (
    <section className="ai-surface overflow-hidden rounded-3xl shadow-soft">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/[.07] px-5 py-5 sm:px-7">
        <div>
          <h2 className="text-xl font-black tracking-tight sm:text-2xl">{symbol} {sessionLabel} forecast</h2>
          {formattedDate && <p className="mt-1 text-sm text-ink/65">Based on candles through {formattedDate}</p>}
          {forecast.sessionsBehind > 0 && (
            <p className="mt-1.5 text-xs font-semibold text-amber-800">
              Price inputs are {forecast.sessionsBehind} trading {forecast.sessionsBehind === 1 ? 'session' : 'sessions'} behind.
            </p>
          )}
          {forecast.universeTier === 2 && forecast.caveat && (
            <p className="mt-1.5 text-xs font-semibold text-amber-800">{forecast.caveat}</p>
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

      {/* Default View: AI Analyst Brief & Position Sizing */}
      <div className="pt-4 sm:pt-5">
        <ForecastProsCons forecast={forecast} />
      </div>

      {/* Collapsible Advanced Quant Breakdown */}
      <div className="border-t border-ink/[.08]">
        <details className="group">
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-mist/50 sm:px-7 [&::-webkit-details-marker]:hidden">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-cobalt/10 text-cobalt">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-black text-ink">Advanced model breakdown</p>
                <p className="text-xs text-ink/55">
                  Volatility{predictedVolPct != null ? ` (${percent(predictedVolPct)} · ±${percent(expectedMove5dPct)})` : ''}
                  {hasDirection ? ` · Direction (${direction.upPct.toFixed(1)}% up)` : ''}
                  {' · Drivers, percentiles & news evidence'}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cobalt">
              <span className="group-open:hidden">Show details</span>
              <span className="hidden group-open:inline">Hide details</span>
              <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </span>
          </summary>

          <div className="grid items-start gap-4 border-t border-ink/[.07] p-4 sm:p-6 xl:grid-cols-2">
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
                <dl className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs font-semibold text-ink/70">
                      Annualized volatility
                      <InfoTip label="What is annualized volatility?" text="Expected yearly size of price swings. Lower means a calmer stock; higher means sharper moves. Measures magnitude only, not direction." />
                    </dt>
                    <dd className="mt-1 text-3xl font-black tracking-tight text-cobalt tabular-nums sm:text-4xl">
                      {predictedVolPct == null ? '—' : <span className="ai-highlight inline-block px-1.5">{percent(predictedVolPct)}</span>}
                    </dd>
                    {currentVolPct != null && <dd className="mt-1 text-xs text-ink/65">vs. {percent(currentVolPct)} recent 20d</dd>}
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-ink/70">
                      Implied {sessionLabel} swing
                      <InfoTip label="What is implied 5-session swing?" text="Estimated ±% price move over the next 5 trading sessions (annualized volatility scaled to 5 days)." />
                    </dt>
                    <dd className="mt-1 text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
                      {expectedMove5dPct == null ? '—' : <span className="ai-highlight inline-block px-1.5">±{percent(expectedMove5dPct)}</span>}
                    </dd>
                    {priceBand && <dd className="mt-1 text-xs font-semibold text-ink/65">~{priceBand}</dd>}
                  </div>
                </dl>
                <dl className="mt-4 grid grid-cols-2 gap-2">
                  <div className={`rounded-xl p-3 ${band80 ? 'ai-highlight' : 'bg-mist/55'}`}>
                    <dt className="text-xs font-semibold text-ink/70">
                      80% confidence band
                      <InfoTip label="What is the 80% confidence band?" text="In 8 out of 10 weeks, realised volatility is expected to fall between the 10th and 90th percentile bounds." />
                    </dt>
                    <dd className="mt-1 text-base font-black tabular-nums">
                      {band80 ? `${percent(band80.lowPct)}–${percent(band80.highPct)}` : '—'}
                    </dd>
                    {band80 && <dd className="mt-0.5 text-[11px] text-ink/60">Q10 – Q90 annualized</dd>}
                  </div>
                  <div className="rounded-xl bg-mist/55 p-3">
                    <dt className="text-xs font-semibold text-ink/70">
                      Realised 20d vol
                      <InfoTip label="What is realised 20d volatility?" text="Actual observed volatility over the past 20 trading sessions, used as a baseline against the forecast." />
                    </dt>
                    <dd className="mt-1 text-base font-black tabular-nums">{percent(currentVolPct)}</dd>
                    <dd className="mt-0.5 text-[11px] text-ink/60">Trailing 20 sessions</dd>
                  </div>
                </dl>
              </div>

              <div className="border-t border-ink/[.08] px-4 sm:px-5">
                <details className="group/sub py-3.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold hover:text-cobalt [&::-webkit-details-marker]:hidden">
                    What drove the volatility forecast?
                    <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open/sub:rotate-180" aria-hidden="true" />
                  </summary>
                  <ForecastDrivers attribution={forecast.attribution} />
                </details>
                <details className="group/sub border-t border-ink/[.08] py-3.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold hover:text-cobalt [&::-webkit-details-marker]:hidden">
                    View volatility percentiles
                    <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open/sub:rotate-180" aria-hidden="true" />
                  </summary>
                  <ForecastDistribution quantileList={forecast.quantileList} />
                  {forecast.dailySwingPct != null && (
                    <p className="mt-3 text-xs leading-5 text-ink/65">
                      About <strong>{percent(forecast.dailySwingPct)} typical daily swing</strong> (annualized volatility ÷ √252).
                    </p>
                  )}
                </details>
              </div>
            </section>

            <ForecastDirection direction={forecast.direction} referenceClose={forecast.close} horizonDays={horizonDays} />
          </div>
        </details>
      </div>

      <ForecastGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </section>
  )
}
