import { useState } from 'react'
import { AlertTriangle, BarChart3, Calendar, Sparkles } from 'lucide-react'
import DataSourceIndicator from '../DataSourceIndicator'
import ForecastDistribution from './ForecastDistribution'
import ForecastGuideModal from './ForecastGuideModal'

const regimeMeta = {
  High: {
    style: 'border-rose-200 bg-rose-50 text-coral',
    plain: 'The model forecasts a higher level of day-to-day variability over the next five sessions.',
  },
  Elevated: {
    style: 'border-amber-200 bg-amber-50 text-amber-700',
    plain: 'The model forecasts elevated day-to-day variability over the next five sessions.',
  },
  Moderate: {
    style: 'border-cobalt/20 bg-lavender/60 text-cobalt',
    plain: 'The model forecasts a moderate level of day-to-day variability.',
  },
  Calm: {
    style: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    plain: 'The model forecasts a lower level of day-to-day variability.',
  },
}

function InfoPill({ children }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-cobalt/5 px-2 py-0.5 text-[9px] font-bold text-cobalt/70">
      <svg className="h-3 w-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm0 3a.75.75 0 1 1 0 1.5A.75.75 0 0 1 8 4Zm-.25 3h1.5v4h-1.5V7Z"/>
      </svg>
      {children}
    </span>
  )
}

function HeroCard({ icon: IconComp, label, value, subtext, tone = '' }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-ink/[.07] bg-white/80 p-4 shadow-sm">
      <div className="flex items-center gap-1.5">
        {IconComp && <IconComp className="h-4 w-4 text-cobalt/75" />}
        <p className="text-[10px] font-black uppercase tracking-[.14em] text-ink/40">{label}</p>
      </div>
      <p className={`text-2xl font-black tabular-nums ${tone}`}>{value}</p>
      {subtext && <p className="text-[10px] font-semibold leading-4 text-ink/40">{subtext}</p>}
    </div>
  )
}

function buildForecastSummary(forecast) {
  const sym = forecast.symbol
  const predVol = forecast.predictedVolPct
  const currVol = forecast.currentVolPct
  const change = forecast.volChangePct
  const bandLow = forecast.band80?.lowPct
  const bandHigh = forecast.band80?.highPct

  const move5d = forecast.expectedMove5dPct ?? (predVol != null ? predVol * Math.sqrt(5 / 252) : null)
  const daily = forecast.dailySwingPct ?? (predVol != null ? predVol / Math.sqrt(252) : null)
  const lowMove5d = bandLow != null ? bandLow * Math.sqrt(5 / 252) : null
  const highMove5d = bandHigh != null ? bandHigh * Math.sqrt(5 / 252) : null
  const isWideRange = lowMove5d != null && highMove5d != null && (highMove5d - lowMove5d >= 6.0 || highMove5d / Math.max(lowMove5d, 0.1) >= 5.0)

  const headline = move5d != null
    ? `Expect ${sym} to move roughly ±${move5d.toFixed(1)}% over the next 5 trading days (~±${daily.toFixed(1)}% per day)${lowMove5d != null && highMove5d != null ? ` — anywhere from ±${lowMove5d.toFixed(1)}% in a quiet week to ±${highMove5d.toFixed(1)}% in a wild week` : ''}.`
    : `${sym} is in a ${String(forecast.regime || 'moderate').toLowerCase()} swing regime this week.`

  let trend = ''
  if (change != null && currVol != null && predVol != null) {
    if (change < -10) {
      trend = `${sym} has been swinging heavily lately, and the model expects it to calm down by ~${Math.abs(change).toFixed(0)}% this week${isWideRange ? ' — though the wide gap between best and worst case means uncertainty is still high' : ''}.`
    } else if (change > 10) {
      trend = `${sym} is heating up (+${change.toFixed(0)}% more movement expected than the last 20 days), so expect bigger daily candles than usual.`
    } else {
      trend = `Movement looks steady compared to the last 20 days — no sudden spike or cool-down expected.`
    }
  }

  let takeaway = daily != null
    ? `Rule of thumb: don't put a stop-loss closer than ~${Math.max(0.5, daily).toFixed(1)}% from your entry, or normal daily noise can knock you out.`
    : 'Size your position so a normal weekly swing stays within your risk limit.'

  if (forecast.regime === 'High' || forecast.regime === 'Elevated' || isWideRange) {
    takeaway = `Trade light & keep stops wide: ${daily != null ? `give it at least ~${Math.max(1, daily).toFixed(1)}% breathing room` : 'use a smaller position size'}, because sharp intraday swings are likely.`
  } else if (forecast.regime === 'Calm') {
    takeaway = `Quiet week ahead: expect small moves${daily != null ? ` (~±${daily.toFixed(1)}%/day)` : ''}, so avoid chasing tiny breakouts without strong volume.`
  }

  if (forecast.universeTier === 2) {
    takeaway += ' (Lower-confidence stock — outside the main training set.)'
  }

  return { headline, trend, takeaway }
}

export default function ForecastDetailPanel({ forecast }) {
  const [guideOpen, setGuideOpen] = useState(false)
  if (!forecast) return null

  const q05 = forecast.quantileList?.find((q) => q.key === '0.05')?.pct ?? forecast.band80?.lowPct ?? 0
  const q95 = forecast.quantileList?.find((q) => q.key === '0.95')?.pct ?? forecast.band80?.highPct ?? 100
  const bandLow = forecast.band80?.lowPct ?? q05
  const bandHigh = forecast.band80?.highPct ?? q95
  const scaleMin = Math.min(q05, forecast.currentVolPct ?? q05, forecast.predictedVolPct ?? q05)
  const scaleMax = Math.max(q95, forecast.currentVolPct ?? q95, forecast.predictedVolPct ?? q95, scaleMin + 1)
  const pos = (val) => `${Math.min(98, Math.max(2, ((val - scaleMin) / (scaleMax - scaleMin)) * 100))}%`
  const bandLeft = `${Math.min(95, Math.max(0, ((bandLow - scaleMin) / (scaleMax - scaleMin)) * 100))}%`
  const bandRight = `${Math.min(95, Math.max(0, 100 - ((bandHigh - scaleMin) / (scaleMax - scaleMin)) * 100))}%`

  const regime = regimeMeta[forecast.regime] || { style: 'border-ink/10 bg-mist text-ink/60', plain: '' }

  // Direction of forecast volatility relative to recent realised volatility.
  const isSpike = forecast.volChangePct != null && forecast.volChangePct < -10
  const dirNote = forecast.volChangePct != null
    ? isSpike
      ? `The forecast (${forecast.predictedVolPct?.toFixed(1)}%) is below recent 20-day realised volatility (${forecast.currentVolPct?.toFixed(1)}%). This describes variability, not price direction.`
      : forecast.volChangePct > 10
        ? 'The forecast is above recent 20-day realised volatility; daily returns may be more variable.'
        : 'The forecast is close to recent 20-day realised volatility.'
    : null

  const summary = buildForecastSummary(forecast)

  return (
    <section className="ai-surface overflow-hidden rounded-[1.75rem] border shadow-soft">
      <div className="grid xl:grid-cols-5">

        {/* ── Left column ── */}
        <div className="p-6 sm:p-8 xl:col-span-3">

          {/* Header row */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-black uppercase tracking-[.2em] text-cobalt">
                  {forecast.symbol} · {forecast.horizonDays} trading days{forecast.modelVersion ? ` · ${forecast.modelVersion}` : ''}
                </p>
                <DataSourceIndicator source="model" />
                {forecast.universeTier != null && (
                  <span
                    title={forecast.universeTier === 1 ? 'Part of the trained reference set; validation metrics are based on this set.' : 'Outside the trained reference set; its validation metrics may not apply.'}
                    className={`cursor-help rounded-full border px-2 py-0.5 text-[9px] font-black uppercase ${forecast.universeTier === 1 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}
                  >
                    Tier {forecast.universeTier}
                  </span>
                )}
                {forecast.sessionsBehind > 0 && (
                  <span className="rounded-full border border-coral/20 bg-coral/5 px-2 py-0.5 text-[9px] font-black uppercase text-coral">
                    {forecast.sessionsBehind} session{forecast.sessionsBehind === 1 ? '' : 's'} behind
                  </span>
                )}
              </div>

              {/* The median forecast is annualised volatility of the next five daily returns. */}
              <div className="mt-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-ink/35">Forecast 5-day volatility</p>
                <h2 className="mt-1 text-5xl font-black tracking-[-.05em] tabular-nums">
                  {forecast.predictedVolPct != null ? `${forecast.predictedVolPct.toFixed(1)}%` : '-'}
                </h2>
                <p className="mt-1 text-sm font-semibold text-ink/50">
                  median annualised estimate from the next 5 daily returns; no price direction or target
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-2">
              <span className={`rounded-full border px-3 py-1.5 text-[9px] font-black uppercase tracking-wide ${regime.style}`}>
                {forecast.regime} volatility
              </span>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="text-[9px] font-black text-cobalt underline-offset-2 hover:underline"
              >
                How to read this?
              </button>
            </div>
          </div>

          {/* Regime plain-english */}
          {regime.plain && (
            <p className="mt-3 text-xs font-semibold leading-5 text-ink/55">{regime.plain}</p>
          )}

          {/* Tier 2 / stale warnings */}
          {forecast.universeTier === 2 && forecast.caveat && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-semibold text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span><strong className="font-black">Outside the reference set:</strong> {forecast.caveat}</span>
            </div>
          )}
          {forecast.sessionsBehind > 0 && (
            <div className="mt-3 rounded-xl border border-coral/20 bg-coral/5 px-4 py-3 text-xs font-semibold text-coral">
              This forecast uses data {forecast.sessionsBehind} trading session{forecast.sessionsBehind === 1 ? '' : 's'} behind the latest panel date; check its as-of date before using it.
            </div>
          )}

          {/* 3-hero cards */}
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <HeroCard
              icon={Calendar}
              label="Volatility band"
              value={forecast.band80 ? `${forecast.band80.lowPct.toFixed(1)}%-${forecast.band80.highPct.toFixed(1)}%` : '-'}
              subtext="10th-90th percentile; annualised"
              tone=""
            />
            <HeroCard
              icon={BarChart3}
              label="Current 20-day vol"
              value={forecast.currentVolPct != null ? `${forecast.currentVolPct.toFixed(1)}%` : '-'}
              subtext="recently observed; annualised"
              tone=""
            />
            <HeroCard
              icon={BarChart3}
              label="Current vs forecast"
              value={forecast.volChangePct != null ? `${forecast.volChangePct > 0 ? '+' : ''}${forecast.volChangePct.toFixed(0)}%` : '—'}
              subtext="change in volatility, not stock return"
              tone={forecast.volChangePct != null ? (forecast.volChangePct < -5 ? 'text-emerald-600' : forecast.volChangePct > 5 ? 'text-coral' : '') : ''}
            />
          </div>

          {/* Deterministic AI Summary */}
          <div className="mt-5 rounded-2xl border border-cobalt/15 bg-gradient-to-br from-lavender/40 via-white to-sky/30 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-lg bg-cobalt/10 text-cobalt">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <p className="text-[10px] font-black uppercase tracking-[.15em] text-cobalt">Smart summary</p>
              </div>
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[9px] font-bold text-ink/40">No direction · Risk only</span>
            </div>
            <div className="mt-3 space-y-2 text-xs leading-5 text-ink/75">
              <p className="font-semibold text-ink/90">{summary.headline}</p>
              {summary.trend && <p>{summary.trend}</p>}
              <p className="text-ink/60">{summary.takeaway}</p>
            </div>
          </div>

          {/* Band range bar — collapsed, secondary */}
          <details className="mt-5 rounded-2xl border border-ink/[.07] bg-white/70">
            <summary className="cursor-pointer select-none px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-ink/45 hover:text-ink/70">
              Show volatility uncertainty (advanced)
            </summary>
            <div className="border-t border-ink/[.06] px-5 pb-5 pt-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="eyebrow">10th to 90th percentile of volatility</p>
                  <p className="mt-1 text-xl font-black tabular-nums">
                    {bandLow != null ? `${bandLow.toFixed(1)}%` : '—'} <span className="text-ink/20">–</span> {bandHigh != null ? `${bandHigh.toFixed(1)}%` : '—'}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-ink/35">a band for realised volatility, not future prices</p>
                </div>
                <div className="text-right">
                  <p className="eyebrow">Current 20d vol</p>
                  <p className="mt-1 text-lg font-black tabular-nums text-cobalt">
                    {forecast.currentVolPct != null ? `${forecast.currentVolPct.toFixed(1)}%` : '—'}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-ink/35">realised baseline</p>
                </div>
              </div>
              <div className="mt-5">
                <div className="relative h-3 rounded-full bg-mist">
                  <div className="absolute inset-y-0 rounded-full bg-gradient-to-r from-sky via-lavender to-peach" style={{ left: bandLeft, right: bandRight }} />
                  {forecast.currentVolPct != null && (
                    <span title={`Current vol: ${forecast.currentVolPct.toFixed(1)}%`} className="absolute top-1/2 h-6 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink/35" style={{ left: pos(forecast.currentVolPct) }} />
                  )}
                  {forecast.predictedVolPct != null && (
                    <span title={`Forecast median: ${forecast.predictedVolPct.toFixed(1)}%`} className="absolute top-1/2 h-8 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cobalt shadow-sm" style={{ left: pos(forecast.predictedVolPct) }} />
                  )}
                </div>
                <div className="mt-2 flex justify-between text-[9px] font-bold text-ink/35 tabular-nums">
                  <span>Quiet end: {q05.toFixed(1)}%</span>
                  <span className="text-cobalt">Median: {forecast.predictedVolPct?.toFixed(1) ?? '—'}%</span>
                  <span>Turbulent end: {q95.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          </details>
        </div>

        {/* ── Right column: quantile distribution ── */}
        <aside className="border-t border-ink/[.07] bg-white/55 p-6 sm:p-8 xl:col-span-2 xl:border-l xl:border-t-0">
          <p className="eyebrow">Volatility distribution</p>
          <h3 className="mt-2 text-xl font-black">How variable might returns be?</h3>
          <p className="mt-2 text-xs leading-5 text-ink/40">
            Each row is a percentile of forecast annualised volatility over the next five sessions, not a possible closing price.
          </p>
          <div className="mt-6">
            <ForecastDistribution quantiles={forecast.quantiles} />
          </div>
          <div className="mt-6 rounded-2xl border border-cobalt/10 bg-lavender/35 p-4">
            <p className="text-[10px] font-black uppercase tracking-[.15em] text-cobalt">Remember</p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-ink/60">
              <li>• Percentiles describe <strong>future realised volatility</strong>, not price levels or the chance of a gain.</li>
              <li>• The <strong>median</strong> divides forecast volatility outcomes in half; it is not a guaranteed result.</li>
              <li>• Check the as-of date and live track record before relying on a forecast.</li>
            </ul>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="mt-3 text-[10px] font-black text-cobalt underline-offset-2 hover:underline"
            >
              Full plain-English guide →
            </button>
          </div>
        </aside>
      </div>
      <ForecastGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </section>
  )
}
