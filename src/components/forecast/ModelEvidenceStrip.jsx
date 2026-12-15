import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useModelEvidence } from '../../hooks/usePredictions'
import DataSourceIndicator from '../DataSourceIndicator'

export default function ModelEvidenceStrip({ accuracy: accuracyProp, health: healthProp, loading: loadingProp, error: errorProp }) {
  const shouldFetch = accuracyProp === undefined && healthProp === undefined && loadingProp === undefined
  const fetched = useModelEvidence()
  const accuracy = shouldFetch ? fetched.accuracy : accuracyProp
  const health = shouldFetch ? fetched.health : healthProp
  const loading = shouldFetch ? fetched.loading : loadingProp
  const error = shouldFetch ? fetched.error : errorProp

  const live = accuracy?.liveSummary

  if (loading) {
    return (
      <section className="surface grid overflow-hidden sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item, index) => (
          <div key={item} className={`p-5 sm:p-6 ${index ? 'border-t border-ink/[.06] sm:border-l sm:border-t-0' : ''}`}>
            <div className="h-3 w-24 animate-pulse rounded bg-mist" />
            <div className="mt-4 h-7 w-20 animate-pulse rounded bg-mist" />
            <div className="mt-2 h-3 w-28 animate-pulse rounded bg-mist/70" />
          </div>
        ))}
      </section>
    )
  }

  if (error || !live) {
    return (
      <section className="surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow">Model track record</p>
          <DataSourceIndicator source="model" label={false} />
        </div>
        <p className="mt-2 text-xs font-semibold text-coral">
          {error || 'No live scored outcomes are available yet — check back after a few trading sessions.'}
        </p>
      </section>
    )
  }

  if (!live.isUsable) {
    const minimum = live.minimumPredictions || 30
    const progress = Math.min(100, Math.round((live.predictions / minimum) * 100))
    return (
      <section className="surface overflow-hidden">
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <p className="eyebrow">Model track record</p>
                <DataSourceIndicator source="model" label={false} />
              </div>
              <h3 className="mt-2 text-lg font-black">Collecting live evidence</h3>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-ink/45">
                Accuracy figures remain hidden until this model has at least {minimum} live scored outcomes. Small samples can produce extreme, misleading correlations.
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black tabular-nums">{live.predictions} / {minimum}</p>
              <p className="text-[10px] font-semibold text-ink/35">{live.modelVersion || 'Current model'}</p>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-mist">
            <div className="h-full rounded-full bg-cobalt transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
        {health && (
          <div className="border-t border-ink/[.06] bg-cream/60 px-5 py-2.5 text-[10px] font-semibold text-ink/45 sm:px-6">
            Data as of <strong className="text-ink/75">{health.latestPanelDate || '—'}</strong> · {health.symbols} NSE stocks tracked
          </div>
        )}
      </section>
    )
  }

  // Plain-English metric cards
  const metrics = [
    {
      label: 'Hit rate',
      value: live.coverage80Pct != null ? `${live.coverage80Pct.toFixed(0)}%` : '—',
      detail: 'of forecasts landed inside the predicted range',
      tone: live.coverage80Pct != null && live.coverage80Pct >= 75 ? 'text-emerald-600' : '',
    },
    {
      label: 'Rank accuracy',
      value: live.correlation != null ? `${(live.correlation * 100).toFixed(0)}%` : '-',
      detail: `model correctly ranks stocks by risk${live.baselineCorrelation != null ? ` (baseline: ${(live.baselineCorrelation * 100).toFixed(0)}%)` : ''}`,
      tone: '',
    },
    {
      label: 'Average error',
      value: live.maePct != null ? `${live.maePct.toFixed(1)}%` : '-',
      detail: 'average miss on predicted annualised volatility',
      tone: '',
    },
    {
      label: 'Forecasts tracked',
      value: String(live.predictions),
      detail: `live out-of-sample · ${live.modelVersion || 'current model'}`,
      tone: '',
    },
  ]

  const statusTone = health?.status === 'ok'
    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
    : health?.status === 'stale'
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-ink/50 bg-mist border-ink/10'

  return (
    <section className="surface overflow-hidden">
      <div className="grid sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, detail, tone }, index) => (
          <div key={label} className={`p-5 sm:p-6 ${index ? 'border-t border-ink/[.06] sm:border-l sm:border-t-0' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow">{label}</p>
              {index === 0 && <DataSourceIndicator source="model" label={false} />}
            </div>
            <p className={`mt-3 text-2xl font-black tracking-[-.04em] tabular-nums ${tone}`}>{value}</p>
            <p className="mt-1 text-[11px] font-semibold leading-4 text-ink/35">{detail}</p>
          </div>
        ))}
      </div>
      {health && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/[.06] bg-cream/60 px-5 py-2.5 text-[10px] font-semibold text-ink/45 sm:px-6">
          <span>
            Data as of <strong className="text-ink/75">{health.latestPanelDate || '—'}</strong> · {health.symbols} NSE stocks tracked
            {health.staleSymbols > 0 ? ` · ${health.staleSymbols} not yet updated` : ''}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${statusTone}`}>
            {health.status === 'ok' ? <><CheckCircle2 className="h-3 w-3" />All good</> : health.status === 'stale' ? <><AlertTriangle className="h-3 w-3" />Stale</> : health.status}
          </span>
        </div>
      )}
    </section>
  )
}
