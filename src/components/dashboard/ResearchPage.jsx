import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useModelEvidence } from '../../hooks/usePredictions'
import { stockForecastPath } from '../../lib/stockRoutes'
import ForecastGrid from '../forecast/ForecastGrid'
import ModelEvidenceStrip from '../forecast/ModelEvidenceStrip'

function ForecastOverview() {
  const evidence = useModelEvidence()
  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-4xl font-black tracking-[-.05em] sm:text-5xl">Stock forecasts</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-ink/65">
          Compare five-session forecasts and see how they performed. Select a stock to read its forecast and track the result.
        </p>
      </header>
      <ModelEvidenceStrip accuracy={evidence.accuracy} loading={evidence.loading} error={evidence.error} reload={evidence.reload} />
      <ForecastGrid allStocks health={evidence.health} />
    </div>
  )
}

export default function ResearchPage() {
  const [params] = useSearchParams()
  const { hash } = useLocation()
  const symbol = params.get('symbol')?.trim().toUpperCase()
  return symbol ? <Navigate replace to={`${stockForecastPath(symbol)}${hash}`} /> : <ForecastOverview />
}
