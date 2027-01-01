import { useState } from 'react'
import { RefreshCw } from 'lucide-react'

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const count = new Intl.NumberFormat('en-IN')
const day = (value) => value ? dateFormat.format(new Date(`${value}T00:00:00Z`)) : ''
const points = (value) => value == null ? '—' : `${value.toFixed(1)}%`

function ScoreMetric({ label, value, detail }) {
  return (
    <div className="min-w-0 p-4 sm:p-5">
      <dt className="text-xs font-bold text-ink/70">{label}</dt>
      <dd className="mt-1 text-2xl font-black tracking-tight tabular-nums">{value}</dd>
      <dd className="mt-1 text-xs leading-5 text-ink/65">{detail}</dd>
    </div>
  )
}

function RangeResults({ score }) {
  const { predictions, inRange, belowRange, aboveRange, meanOutsideGapPct } = score
  if (inRange == null) return null
  const segments = belowRange != null && aboveRange != null
    ? [
        { name: 'Below range', count: belowRange, color: 'bg-amber-400' },
        { name: 'Inside range', count: inRange, color: 'bg-emerald-600' },
        { name: 'Above range', count: aboveRange, color: 'bg-rose-500' },
      ]
    : [
        { name: 'Inside range', count: inRange, color: 'bg-emerald-600' },
        { name: 'Outside range', count: predictions - inRange, color: 'bg-rose-500' },
      ]

  return (
    <div className="border-t border-ink/10 px-4 py-4 sm:px-5">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-mist" aria-hidden="true">
        {segments.map((segment) => <div key={segment.name} className={segment.color} style={{ width: `${segment.count / predictions * 100}%` }} />)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-ink/75">
        {segments.map((segment) => (
          <li key={segment.name} className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${segment.color}`} aria-hidden="true" />
            {segment.name} <strong className="text-ink tabular-nums">{count.format(segment.count)}</strong>
          </li>
        ))}
      </ul>
      {meanOutsideGapPct != null && (
        <p className="mt-2 text-xs leading-5 text-ink/65">When a forecast missed the range, actual volatility was <strong>{points(meanOutsideGapPct)}</strong> beyond the nearest bound on average.</p>
      )}
    </div>
  )
}

function ScoreResults({ score }) {
  const { predictions, published, stocksScored, inRange, coverage80Pct, maePct, meanRangeWidthPct, baselinePredictions, baselineMaePct, pairedModelMaePct } = score
  return (
    <>
      <dl className="grid grid-cols-2 gap-px border-t border-ink/10 bg-ink/10 xl:grid-cols-4 [&>div]:bg-white">
        <ScoreMetric label="Pass rate" value={coverage80Pct == null ? '—' : `${coverage80Pct.toFixed(1)}%`}
          detail={inRange == null ? 'Share inside the forecast’s 80% volatility range' : `${count.format(inRange)} inside the 80% volatility range · 80% target`} />
        <ScoreMetric label="Average absolute error" value={points(maePct)} detail="Average gap between forecast median and actual annualized volatility" />
        <ScoreMetric label="Verified forecasts" value={count.format(predictions)}
          detail={stocksScored == null ? 'Completed five-session results' : `Across ${count.format(stocksScored)} ${stocksScored === 1 ? 'stock' : 'stocks'}`} />
        <ScoreMetric label={meanRangeWidthPct == null ? 'Baseline error' : 'Average range width'}
          value={points(meanRangeWidthPct ?? baselineMaePct)}
          detail={meanRangeWidthPct == null ? 'Uses volatility from the prior 20 sessions' : 'Average distance between the lower and upper bounds'} />
      </dl>
      <RangeResults score={score} />
      <div className="space-y-1 border-t border-ink/10 bg-lavender/30 px-4 py-3 text-xs leading-5 text-ink/70 sm:px-5">
        {published > predictions && score.forecastDate && (
          <p>{count.format(predictions)} of {count.format(published)} published forecasts have a verified result. The other {count.format(published - predictions)} are still unscored.</p>
        )}
        {baselinePredictions > 0 && baselineMaePct != null && pairedModelMaePct != null && (
          <p>On the same {count.format(baselinePredictions)} forecasts, the model averaged <strong>{points(pairedModelMaePct)}</strong> error versus <strong>{points(baselineMaePct)}</strong> for the prior-20-session volatility baseline.</p>
        )}
        <p>Error is the direct difference between forecast and actual volatility (e.g., a 30% forecast vs. 40% actual is a 10% error).</p>
      </div>
    </>
  )
}

export default function ModelEvidenceStrip({ accuracy, loading, error, reload }) {
  const [selectedModel, setSelectedModel] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const models = accuracy?.liveByModel ?? []
  const model = models.find((row) => String(row.modelVersion) === selectedModel) ?? accuracy?.liveSummary
  const cohorts = (accuracy?.liveByForecastDate ?? []).filter((row) => row.modelVersion === model?.modelVersion)
  const scope = selectedDate === 'all' || !cohorts.length ? 'all'
    : cohorts.find((row) => row.forecastDate === selectedDate)?.forecastDate || cohorts[0].forecastDate
  const score = scope === 'all' ? model : cohorts.find((row) => row.forecastDate === scope)
  const scoredDates = score?.firstForecastDate && score.firstForecastDate === score.latestForecastDate
    ? day(score.firstForecastDate)
    : score?.firstForecastDate && `${day(score.firstForecastDate)} to ${day(score.latestForecastDate)}`
  const context = [
    scope === 'all' && scoredDates && `Forecasts dated ${scoredDates}`,
    score?.latestTargetDate && `Scored through ${day(score.latestTargetDate)} close`,
    models.length === 1 && model?.modelVersion && `Model ${model.modelVersion}`,
  ].filter(Boolean).join(' · ')

  return (
    <section className="surface overflow-hidden" aria-labelledby="all-stock-accuracy">
      <header className="flex flex-wrap items-start justify-between gap-4 px-4 py-5 sm:px-5">
        <div className="min-w-0">
          <h2 id="all-stock-accuracy" className="text-xl font-black tracking-tight">All-stock volatility results</h2>
          <p className="mt-1 text-sm text-ink/65">Verified results after five trading sessions across the model’s stock universe.</p>
        </div>
        <button type="button" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-ink/15 bg-white px-3 text-xs font-bold text-cobalt hover:bg-lavender disabled:opacity-55"
          onClick={() => reload({ refresh: true })} disabled={loading}>
          <RefreshCw size={14} aria-hidden="true" />{loading ? 'Refreshing…' : 'Refresh results'}
        </button>
      </header>
      {error && <p role="status" className="border-t border-ink/10 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:px-5">{score ? 'Refresh failed. Showing previously loaded results.' : error}</p>}
      {score ? (
        <>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-t border-ink/10 px-4 py-3 sm:px-5">
            {models.length > 1 && (
              <label className="min-w-0 space-y-1 text-xs font-bold text-ink/70">
                <span className="block">Model version</span>
                <select className="field h-9 max-w-full text-xs" value={String(model.modelVersion)}
                  onChange={(event) => { setSelectedModel(event.target.value); setSelectedDate('') }}>
                  {models.map((row) => <option key={String(row.modelVersion)} value={String(row.modelVersion)}>{row.modelVersion || 'Unlabelled model'}</option>)}
                </select>
              </label>
            )}
            {cohorts.length > 0 && (
              <label className="space-y-1 text-xs font-bold text-ink/70">
                <span className="block">Forecast date</span>
                <select className="field h-9 text-xs" value={scope} onChange={(event) => setSelectedDate(event.target.value)}>
                  {cohorts.map((row) => <option key={row.forecastDate} value={row.forecastDate}>{day(row.forecastDate)}</option>)}
                  <option value="all">All recorded dates</option>
                </select>
              </label>
            )}
            <p className="min-w-0 break-words pb-1.5 text-xs leading-5 text-ink/65">{context || 'Combined results for the model'}</p>
          </div>
          <ScoreResults score={score} />
        </>
      ) : !error && (
        <p role="status" className="border-t border-ink/10 px-4 py-5 text-sm text-ink/65 sm:px-5">
          {loading ? 'Loading verified results…' : 'Verified results will appear here after the five-session closing data is processed.'}
        </p>
      )}
    </section>
  )
}
