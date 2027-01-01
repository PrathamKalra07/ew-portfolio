import { AlertCircle, CheckCircle2, Scale, ShieldAlert, Sparkles, TrendingUp } from 'lucide-react'

const pct = (value) => value == null ? null : `${value.toFixed(1)}%`

const stanceBadgeStyles = {
  positive: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20',
  cautious: 'bg-rose-600 text-white shadow-sm shadow-rose-600/20',
  neutral: 'bg-slate-800 text-white shadow-sm shadow-slate-800/15',
}

const thesisBoxStyles = {
  positive: 'border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/40',
  cautious: 'border-rose-200/80 bg-gradient-to-br from-white via-white to-rose-50/40',
  neutral: 'border-ink/10 bg-white',
}

function fallbackBrief(forecast) {
  const { predictedVolPct, currentVolPct, expectedMove5dPct, regime, direction } = forecast
  const hasDirection = direction?.status === 'available'
  const pros = []
  const cons = []

  if (predictedVolPct != null && currentVolPct != null) {
    if (predictedVolPct < currentVolPct - 0.5) {
      pros.push({ title: 'Calming volatility', detail: `Forecast volatility (${pct(predictedVolPct)}) is below the 20-session baseline (${pct(currentVolPct)}).` })
    } else if (predictedVolPct > currentVolPct + 0.5) {
      cons.push({ title: 'Rising turbulence', detail: `Forecast volatility (${pct(predictedVolPct)}) is above the recent 20-session level (${pct(currentVolPct)}).` })
    }
  }
  if (hasDirection) {
    if (direction.upPct >= 53) pros.push({ title: 'Constructive 5-session odds', detail: `Model estimates a ${pct(direction.upPct)} chance of closing higher.` })
    if (direction.flatOrLowerPct >= 53) cons.push({ title: 'Downside / flat skew', detail: `Model puts flat-or-lower odds at ${pct(direction.flatOrLowerPct)}.` })
    if ((direction.newsEffectPp ?? 0) >= 0.5) pros.push({ title: 'Positive news tailwind', detail: `Indexed coverage lifted higher-close odds by +${direction.newsEffectPp.toFixed(1)}%.` })
    if ((direction.newsEffectPp ?? 0) <= -0.5) cons.push({ title: 'Negative news drag', detail: `Indexed coverage lowered higher-close odds by ${direction.newsEffectPp.toFixed(1)}%.` })
  }

  const up = hasDirection ? direction.upPct : 50
  const negShock = hasDirection && (direction.shockAdjustmentPct ?? 0) <= -2.0
  const stance = up >= 55 && !negShock ? 'Buy' : (up < 40 || (up <= 45 && negShock)) ? 'Sell / Reduce' : up < 46 ? 'Wait / Hold' : 'Hold'
  const stance_tone = stance === 'Buy' ? 'positive' : stance === 'Sell / Reduce' ? 'cautious' : 'neutral'
  const sizing_tier = regime === 'Calm' ? 'Standard (4–5% max)' : regime === 'Moderate' ? 'Moderate (2–4% max)' : 'Light (1–2% max)'
  const stop_buffer = expectedMove5dPct != null ? `~${(expectedMove5dPct * 1.2).toFixed(1)}%` : '—'

  return { stance, stance_tone, sizing_tier, stop_buffer, thesis: '', pros, cons, source: 'rule-based' }
}

export default function ForecastProsCons({ forecast }) {
  if (!forecast) return null
  const brief = forecast.aiBrief?.thesis ? forecast.aiBrief : fallbackBrief(forecast)
  const pros = Array.isArray(brief.pros) ? brief.pros : []
  const cons = Array.isArray(brief.cons) ? brief.cons : []
  const isLlm = Boolean(forecast.aiBrief?.thesis)
  const badgeClass = stanceBadgeStyles[brief.stance_tone] || stanceBadgeStyles.neutral
  const boxClass = thesisBoxStyles[brief.stance_tone] || thesisBoxStyles.neutral

  return (
    <div className="space-y-4 px-4 pb-6 pt-1 sm:px-6">
      {/* Executive Stance & Thesis Card */}
      <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${boxClass}`}>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black tracking-wide ${badgeClass}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-white/90" aria-hidden="true" />
            {brief.stance}
          </span>
          {brief.sizing_tier && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/[.08] bg-mist/80 px-3 py-1 text-xs font-semibold text-ink/75">
              <Scale className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              <span>Sizing: <strong className="font-extrabold text-ink">{brief.sizing_tier}</strong></span>
              {brief.stop_buffer && brief.stop_buffer !== '—' && (
                <span className="border-l border-ink/15 pl-2 text-ink/60">Stop <strong className="font-bold text-ink/80">{brief.stop_buffer}</strong></span>
              )}
            </span>
          )}
          {isLlm && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-cobalt/[.08] px-2.5 py-1 text-[11px] font-bold text-cobalt">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              AI Analyst Brief
            </span>
          )}
        </div>

        {brief.thesis && (
          <p className="mt-3.5 text-[13.5px] leading-6 text-ink/85">
            {brief.thesis}
          </p>
        )}
      </div>

      {/* Bull Case vs Risk Factors */}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-emerald-200/70 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/60 px-4 py-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[.1em] text-emerald-900">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" /> Bull case
            </p>
            <span className="text-[11px] font-semibold text-emerald-800/70">{pros.length} {pros.length === 1 ? 'factor' : 'factors'}</span>
          </div>
          <div className="p-4">
            {pros.length ? (
              <ul className="space-y-3">
                {pros.map((item, idx) => (
                  <li key={item.title || idx} className="flex items-start gap-2.5 text-xs leading-5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-ink">{item.title}</p>
                      <p className="mt-0.5 text-ink/65">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink/55">No strong near-term upside catalysts identified.</p>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-rose-200/70 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50/60 px-4 py-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[.1em] text-rose-900">
              <ShieldAlert className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" /> Risk factors
            </p>
            <span className="text-[11px] font-semibold text-rose-800/70">{cons.length} {cons.length === 1 ? 'factor' : 'factors'}</span>
          </div>
          <div className="p-4">
            {cons.length ? (
              <ul className="space-y-3">
                {cons.map((item, idx) => (
                  <li key={item.title || idx} className="flex items-start gap-2.5 text-xs leading-5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-ink">{item.title}</p>
                      <p className="mt-0.5 text-ink/65">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink/55">No major near-term risk flags identified.</p>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-ink/45">
        Model-generated Buy/Hold/Sell research signal from forecasts, fundamentals, and news — not SEBI-registered investment advice.
      </p>
    </div>
  )
}
