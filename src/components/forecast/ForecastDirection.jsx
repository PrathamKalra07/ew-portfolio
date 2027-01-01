import { AlertTriangle, ArrowUpRight, ChevronDown, Zap } from 'lucide-react'
import InfoTip from '../ui/InfoTip'

const articleTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
})
const priceFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const driverLabels = {
  short_momentum: 'Recent momentum and relative returns',
  trend: 'Longer trends and technical indicators',
  candles: 'Recent price candles',
  market: 'Nifty 50 and market relationship',
  volume: 'Trading volume',
  volatility: 'Recent volatility',
  calendar: 'Trading calendar',
  news: 'News inputs',
  other: 'Other model inputs',
}

function timestamp(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : `${articleTime.format(date)} IST`
}

function DirectionDrivers({ drivers }) {
  const higher = drivers.effects.filter(({ effectPp }) => effectPp >= 0.05).sort((a, b) => b.effectPp - a.effectPp)
  const lower = drivers.effects.filter(({ effectPp }) => effectPp <= -0.05).sort((a, b) => a.effectPp - b.effectPp)
  const returns = [[3, drivers.return3Pct], [5, drivers.return5Pct]].filter(([, value]) => value != null)
  return (
    <div className="pt-3">
      <p className="text-xs leading-5 text-ink/65">
        Moved the higher-close estimate from a {drivers.baseUpPct.toFixed(1)}% model baseline.
        {returns.length > 0 && ` Recent returns: ${returns.map(([days, value]) => `${days}d ${value >= 0.05 ? '+' : ''}${value.toFixed(1)}%`).join(' · ')}.`}
      </p>
      <div className="ai-highlight mt-3 grid gap-3 rounded-xl p-3 sm:grid-cols-2">
        {[
          { title: 'Raised the odds', effects: higher, tone: 'text-teal-800' },
          { title: 'Lowered the odds', effects: lower, tone: 'text-rose-800' },
        ].map(({ title, effects, tone }) => (
          <div key={title}>
            <p className="text-xs font-bold">{title}</p>
            {effects.length ? (
              <ul className="mt-1.5 space-y-1.5 text-xs leading-4 text-ink/75">
                {effects.map(({ key, effectPp }) => (
                  <li key={key} className="flex justify-between gap-2">
                    <span>{driverLabels[key] || driverLabels.other}</span>
                    <span className={`shrink-0 font-bold tabular-nums ${tone}`}>{effectPp > 0 ? '+' : ''}{effectPp.toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-1.5 text-xs text-ink/65">No effect above rounding.</p>}
          </div>
        ))}
      </div>
    </div>
  )
}

function ArticleEvidenceList({ articles, cutoffUtc }) {
  const grouped = articles.every((article) => article.event_id != null)
  const byEvent = new Map()
  for (const [index, article] of articles.entries()) {
    const eventId = grouped ? article.event_id : index
    const members = byEvent.get(eventId) || []
    members.push(article)
    byEvent.set(eventId, members)
  }

  return (
    <div className="mt-3 max-h-64 space-y-2 overflow-y-auto text-sm">
      {[...byEvent].map(([id, members]) => (
        <div key={id} className="rounded-lg border border-ink/[.08] px-2.5">
          {members.length > 1 && <p className="pt-2 text-xs font-bold text-ink/65">Same event · {members.length} articles</p>}
          <ul className="divide-y divide-ink/[.08]">
            {members.map((article) => (
              <li key={article.url || `${article.title}-${article.published_at}`} className="break-words py-2">
                {/^https?:\/\//i.test(article.url || '') ? (
                  <a className="font-semibold text-cobalt hover:underline" href={article.url} target="_blank" rel="noreferrer">{article.title || 'Read article'}</a>
                ) : <span className="font-semibold">{article.title || 'Untitled article'}</span>}
                <p className="mt-0.5 text-xs text-ink/65">
                  {[article.source, timestamp(article.published_at)].filter(Boolean).join(' · ')}
                </p>
                {cutoffUtc && article.indexed_at && new Date(article.indexed_at) > new Date(cutoffUtc) && (
                  <p className="mt-0.5 text-xs text-ink/55">Indexed after the publication cutoff</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export default function ForecastDirection({ direction, referenceClose, horizonDays }) {
  const available = direction?.status === 'available'
  const preview = direction?.forecastKind === 'manual_preview'
  const articles = direction?.newsEvidence || []
  const effect = direction?.newsEffectPp
  const baseline = effect == null || !available ? null : direction.upPct - effect
  const displayEffect = effect != null && Math.abs(effect) < 0.05 ? 0 : effect
  const hasShock = Boolean(
    available && direction?.shockCatalyst && direction?.shockAdjustmentPct != null && Math.abs(direction.shockAdjustmentPct) >= 0.05
  )

  return (
    <section className="min-w-0 rounded-2xl border border-ink/10 bg-white">
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-black">
            <ArrowUpRight className="h-5 w-5 text-teal-700" aria-hidden="true" /> Direction
          </h3>
          {available && (preview || direction.experimental) && (
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
              {preview ? 'Experimental preview' : 'Experimental model'}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-sm text-ink/65">
          Will it close above {referenceClose == null ? 'the reference close' : `${priceFormat.format(referenceClose)}`} after {horizonDays} sessions?
        </p>

        {available ? (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs font-semibold text-ink/70">
                  Closes higher
                  <InfoTip label="What does Closes higher mean?" text="Model probability that the stock finishes above the reference close after 5 trading sessions." />
                </dt>
                <dd className="mt-1 text-3xl font-black tracking-tight text-teal-800 tabular-nums sm:text-4xl">
                  <span className="ai-highlight inline-block px-1.5">{direction.upPct.toFixed(1)}%</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink/70">Closes flat or lower</dt>
                <dd className="mt-1 text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
                  <span className="ai-highlight inline-block px-1.5">{direction.flatOrLowerPct.toFixed(1)}%</span>
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
              <div className="rounded-full bg-teal-600" style={{ width: `${direction.upPct}%` }} />
            </div>

            {baseline != null && (
              <dl className="ai-highlight mt-4 grid grid-cols-3 gap-2 rounded-xl p-3">
                <div>
                  <dt className="text-[11px] font-semibold text-ink/65">Without news</dt>
                  <dd className="mt-0.5 text-base font-black tabular-nums">{baseline.toFixed(1)}%</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-ink/65">With news</dt>
                  <dd className="mt-0.5 text-base font-black tabular-nums">{direction.upPct.toFixed(1)}%</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-ink/65">
                    News effect
                    <InfoTip label="What is News effect?" text="How much indexed stock & sector news shifted the higher-close probability compared to price and market inputs alone." />
                  </dt>
                  <dd className={`mt-0.5 text-base font-black tabular-nums ${displayEffect > 0 ? 'text-teal-700' : displayEffect < 0 ? 'text-rose-700' : 'text-ink'}`}>
                    {displayEffect > 0 ? '+' : ''}{displayEffect.toFixed(1)}%
                  </dd>
                </div>
              </dl>
            )}

            {hasShock && (
              <div
                className={`mt-3 rounded-xl border p-3 text-xs leading-5 ${
                  direction.shockAdjustmentPct < 0
                    ? 'border-rose-300/70 bg-rose-50/70 text-rose-950'
                    : 'border-emerald-300/70 bg-emerald-50/70 text-emerald-950'
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5 font-bold">
                  {direction.shockAdjustmentPct < 0
                    ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                    : <Zap className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />}
                  <span>
                    High-impact {direction.shockCatalyst.scope === 'sector' ? 'sector ' : ''}event:{' '}
                    {direction.shockAdjustmentPct > 0 ? '+' : ''}{direction.shockAdjustmentPct.toFixed(1)}%
                  </span>
                  {direction.shockCatalyst.catalyst_type && (
                    <span className="ml-auto rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink/70">
                      {direction.shockCatalyst.catalyst_type.replace('_', ' ')}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-semibold">
                  {/^https?:\/\//i.test(direction.shockCatalyst.url || '') ? (
                    <a href={direction.shockCatalyst.url} target="_blank" rel="noreferrer" className="hover:underline">
                      {direction.shockCatalyst.title}
                    </a>
                  ) : direction.shockCatalyst.title}
                </p>
              </div>
            )}
          </>
        ) : (
          <p className="mt-5 rounded-xl bg-mist/55 p-3 text-sm text-ink/65">
            {direction?.status === 'unavailable' ? 'Direction is temporarily unavailable.' : 'A direction forecast is pending for this session.'}
          </p>
        )}
      </div>

      {available && (
        <div className="border-t border-ink/[.08] px-4 sm:px-5">
          {direction.drivers && (
            <details className="group py-3.5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold hover:text-cobalt [&::-webkit-details-marker]:hidden">
                What drove the direction forecast?
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <DirectionDrivers drivers={direction.drivers} />
            </details>
          )}
          <details className="group border-t border-ink/[.08] py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold hover:text-cobalt [&::-webkit-details-marker]:hidden">
              <span>
                {articles.length > 0
                  ? `News articles used in this forecast (${articles.length})`
                  : 'News coverage for this forecast'}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            {articles.length > 0 ? (
              <ArticleEvidenceList articles={articles} cutoffUtc={direction.cutoffUtc} />
            ) : (
              <p className="mt-2.5 text-xs leading-5 text-ink/65">
                {direction.newsObserved === false
                  ? `No eligible articles were published in the 72 hours before ${timestamp(direction.cutoffUtc) || 'the forecast cutoff'}.`
                  : 'Article details are unavailable for this forecast.'}
              </p>
            )}
          </details>
        </div>
      )}
    </section>
  )
}
