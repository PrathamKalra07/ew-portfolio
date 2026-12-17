import { useState } from 'react'
import { useMarketData } from '../../contexts/MarketDataContext'
import { useMarketSnapshot } from '../../hooks/useMarketSnapshot'
import { useMarketSearch } from '../../hooks/useMarketSearch'
import { useModelEvidence } from '../../hooks/usePredictions'
import { useWatchlists } from '../../hooks/useWatchlists'
import ForecastGrid from '../forecast/ForecastGrid'
import MarketSnapshotGrid from '../market/MarketSnapshotGrid'
import UnifiedWatchlistPanel from '../watchlists/UnifiedWatchlistPanel'
import MarketPulseHero from './MarketPulseHero'

export default function OverviewPage() {
  const [marketView, setMarketView] = useState('movers')
  const market = useMarketData()
  const watchlist = useWatchlists()
  const search = useMarketSearch()
  const snapshot = useMarketSnapshot(marketView === 'sectors')
  const evidence = useModelEvidence()

  return (
    <div className="space-y-7 xl:space-y-9">
      <MarketPulseHero market={market} accuracy={evidence.accuracy} health={evidence.health} />
      <MarketSnapshotGrid data={snapshot} view={marketView} onViewChange={setMarketView} />
      <UnifiedWatchlistPanel watchlist={watchlist} search={search} market={market} />
      <ForecastGrid watchlist={watchlist} health={evidence.health} />
    </div>
  )
}
