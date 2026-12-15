import { useAuth } from '../../contexts/AuthContext'
import DataSourceIndicator from '../DataSourceIndicator'
import Icon from '../ui/Icon'

// Time-of-day greeting
function getGreeting() {
  const hour = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

// Is NSE session likely open? 09:15–15:30 IST Mon–Fri
function getSessionStatus() {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const day = ist.getDay() // 0=Sun,6=Sat
  const mins = ist.getHours() * 60 + ist.getMinutes()
  if (day === 0 || day === 6) return { open: false, label: 'Market closed' }
  if (mins >= 9 * 60 + 15 && mins < 15 * 60 + 30) return { open: true, label: 'Market open' }
  if (mins >= 15 * 60 + 30) return { open: false, label: 'Market closed · Forecasts updating ~19:30' }
  return { open: false, label: 'Pre-market' }
}

function StatCard({ icon, iconColor = 'text-cobalt', value, label, sub, wide }) {
  return (
    <div className={`flex flex-col rounded-xl border border-ink/[.08] bg-white/80 p-4 shadow-sm ${wide ? 'col-span-2 sm:col-span-1' : ''}`}>
      <Icon name={icon} className={`h-5 w-5 ${iconColor}`} />
      <p className="mt-4 text-2xl font-black tabular-nums leading-none">{value ?? '—'}</p>
      <p className="mt-1.5 text-[9px] font-bold uppercase tracking-wider text-ink/40">{label}</p>
      {sub && <p className="mt-1 text-[10px] font-semibold text-ink/30">{sub}</p>}
    </div>
  )
}

export default function MarketPulseHero({ market, accuracy, health }) {
  const { user } = useAuth()
  const displayName = user?.attributes?.name || user?.signInDetails?.loginId || user?.username || 'Investor'
  const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date())
  const source = market.live ? 'fargate' : 'lambda'
  const live = accuracy?.liveSummary
  const usableLive = live?.isUsable ? live : null
  const session = getSessionStatus()

  // Stat card values — all from live API where possible
  const hitRate = usableLive?.coverage80Pct != null ? `${usableLive.coverage80Pct.toFixed(0)}%` : null
  const stocksTracked = health?.symbols ? String(health.symbols) : null
  const panelDate = health?.latestPanelDate ?? null
  const liveOutcomes = usableLive?.predictions != null ? String(usableLive.predictions) : null
  const maePct = usableLive?.maePct != null ? `${usableLive.maePct.toFixed(1)}%` : null

  // Fallback: if no live accuracy yet, show static-but-honest cards
  const cards = usableLive
    ? [
        {
          icon: 'shield',
          iconColor: 'text-emerald-600',
          value: hitRate,
          label: 'Hit rate',
          sub: 'of forecasts landed inside the predicted range',
        },
        {
          icon: 'pulse',
          iconColor: 'text-cobalt',
          value: usableLive.correlation != null ? `${(usableLive.correlation * 100).toFixed(0)}%` : '—',
          label: 'Rank accuracy',
          sub: `model correctly ranks stocks by risk${usableLive.baselineCorrelation != null ? ` (baseline: ${(usableLive.baselineCorrelation * 100).toFixed(0)}%)` : ''}`,
        },
        {
          icon: 'forecast',
          iconColor: 'text-coral',
          value: maePct,
          label: 'Average error',
          sub: 'average miss on predicted annualised volatility',
        },
        {
          icon: 'forecast',
          value: liveOutcomes,
          label: 'Forecasts tracked',
          sub: `live out-of-sample · ${usableLive.modelVersion || 'current model'}`,
        },
      ]
    : [
        {
          icon: 'clock',
          iconColor: 'text-cobalt',
          value: '5 days',
          label: 'Forecast horizon',
          sub: 'next 5 trading sessions',
        },
        {
          icon: 'shield',
          iconColor: 'text-emerald-600',
          value: stocksTracked ?? '~476',
          label: 'NSE stocks tracked',
          sub: panelDate ? `panel ${panelDate}` : 'Nifty 500 universe',
        },
        {
          icon: 'pulse',
          iconColor: 'text-coral',
          value: live ? `${live.predictions}/${live.minimumPredictions || 30}` : (session.open ? 'Open' : 'Closed'),
          label: live ? 'Live evidence' : session.label,
          sub: live ? 'collecting outcomes before showing accuracy' : 'Forecasts update at 19:30 IST',
          wide: true,
        },
      ]

  return (
    <section className="relative overflow-hidden rounded-2xl border border-cobalt/10 bg-gradient-to-br from-[#fcfcff] via-[#f8f9ff] to-[#f3f8fb] px-6 py-7 text-ink shadow-soft sm:px-8 sm:py-9 xl:px-10">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-cobalt" />
      <div className="pointer-events-none absolute -right-32 -top-40 h-80 w-80 rounded-full border-[64px] border-lavender/60" />
      <div className="relative grid gap-8 xl:grid-cols-[1fr_auto] xl:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[10px] font-bold uppercase tracking-[.22em] text-cobalt">
              {getGreeting()} · {today}
            </p>
            <DataSourceIndicator source={source} />
            <span className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-black ${session.open ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-ink/10 bg-mist text-ink/40'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${session.open ? 'bg-emerald-500 animate-pulse' : 'bg-ink/25'}`} />
              {session.open ? 'Live' : 'Closed'}
            </span>
          </div>
          <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.02] tracking-[-.05em] sm:text-5xl xl:text-6xl">
            Welcome back
          </h1>
          <p className="mt-1.5 max-w-3xl truncate text-xl font-extrabold tracking-[-.03em] text-cobalt sm:text-2xl">
            {displayName}
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-ink/50">
            SmartNifty forecasts how much a stock could swing over the next 5 trading sessions
            - across {stocksTracked ?? '~476'} NSE stocks. No direction guesses, just calibrated ranges.
          </p>
        </div>

        <div className={`grid grid-cols-2 gap-2 ${usableLive ? 'xl:w-[520px]' : 'sm:grid-cols-3 xl:w-[440px]'}`}>
          {cards.map((c) => (
            <StatCard key={c.label} {...c} />
          ))}
        </div>
      </div>
      {health && <div className="relative mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-ink/[.07] pt-3 text-[10px] font-semibold text-ink/45">
        <span>Data as of <strong>{panelDate || '—'}</strong> · {health.symbols} NSE stocks tracked{health.staleSymbols > 0 ? ` · ${health.staleSymbols} not yet updated` : ''}</span>
        <span>{health.status === 'ok' ? 'All good' : health.status === 'stale' ? 'Stale' : health.status}</span>
      </div>}
    </section>
  )
}
