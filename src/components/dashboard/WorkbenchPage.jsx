import { useEffect, useMemo, useState } from 'react'
import { ChartNoAxesCombined, SlidersHorizontal, Telescope } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useMarketSnapshot } from '../../hooks/useMarketSnapshot'
import { usePredictionsList } from '../../hooks/usePredictions'
import { useWorkbenchPortfolio } from '../../hooks/useWorkbenchPortfolio'
import { sectorQuotes } from '../../lib/workbenchMetrics'
import WorkbenchScreener from '../workbench/WorkbenchScreener'
import { WorkbenchPortfolioRisk, WorkbenchStress } from '../workbench/WorkbenchRisk'
import WorkbenchGuideEntry from '../workbench/WorkbenchGuide'
import './WorkbenchPage.css'

const views = [
  { id: 'screener', label: 'Screener', icon: Telescope },
  { id: 'risk', label: 'Portfolio risk', icon: ChartNoAxesCombined },
  { id: 'stress', label: 'Stress test', icon: SlidersHorizontal },
]

export default function WorkbenchPage() {
  const [params] = useSearchParams()
  const selected = views.find(({ id }) => id === params.get('view'))?.id || 'screener'
  const [requestedPortfolio, setRequestedPortfolio] = useState(selected !== 'screener')
  const { user } = useAuth()
  const account = user?.userId || user?.username || 'signed-in'
  const forecasts = usePredictionsList()
  const market = useMarketSnapshot(true)
  const quotes = useMemo(() => sectorQuotes(market.sectors), [market.sectors])
  const portfolio = useWorkbenchPortfolio(requestedPortfolio || selected !== 'screener')
  const refreshForecasts = forecasts.reload

  useEffect(() => {
    const timer = window.setInterval(refreshForecasts, 5 * 60_000)
    return () => window.clearInterval(timer)
  }, [refreshForecasts])

  useEffect(() => {
    if (selected !== 'screener') setRequestedPortfolio(true)
  }, [selected])

  return (
    <div className="min-w-0 space-y-6">
      <header className="relative overflow-hidden rounded-3xl border border-cobalt/15 bg-[#eef0ff] px-5 py-6 sm:px-8 sm:py-8">
        <div aria-hidden="true" className="wb-hero-grid" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black leading-tight tracking-[-.04em] sm:text-5xl">Research &amp; Portfolio Workbench</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/70 sm:text-base">Find stocks that fit your criteria, see where your holdings are concentrated, and test how they could respond to a market shock.</p>
          </div>
          <WorkbenchGuideEntry key={account} account={account} />
        </div>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Workbench views">
        {views.map(({ id, label, icon: Icon }) => (
          <Link key={id} to={id === 'screener' ? '/workbench' : `/workbench?view=${id}`}
            aria-current={selected === id ? 'page' : undefined}
            className={`flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-bold sm:px-4 sm:text-sm ${selected === id ? 'border-cobalt bg-cobalt text-white' : 'border-ink/15 bg-white text-ink/75 hover:border-cobalt/50'}`}>
            <Icon size={16} aria-hidden="true" />{label}
          </Link>
        ))}
      </nav>
      <div hidden={selected !== 'screener'}>
        <WorkbenchScreener key={account} account={account} forecasts={forecasts} quotes={quotes} market={market} marketError={market.error || market.partial} />
      </div>
      {selected === 'risk' && <WorkbenchPortfolioRisk portfolio={portfolio} quotes={quotes} />}
      {selected === 'stress' && <WorkbenchStress portfolio={portfolio} />}
    </div>
  )
}
