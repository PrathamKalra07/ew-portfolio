import { lazy, Suspense } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMarketData } from '../../contexts/MarketDataContext'
import { useModelEvidence } from '../../hooks/usePredictions'
import { useStockQuote } from '../../hooks/useStockQuote'
import ForecastGrid from '../forecast/ForecastGrid'
import ModelEvidenceStrip from '../forecast/ModelEvidenceStrip'
import StockQuoteHeader from './StockQuoteHeader'

const StockForecastSection = lazy(() => import('../forecast/StockForecastSection'))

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

function StockForecastPage({ symbol }) {
  const market = useMarketData()
  const { quote, updatedAt, currentQuote, live, loading } = useStockQuote(symbol, 'NSE', market)

  return (
    <div className="min-w-0 space-y-6">
      <Link to="/recommendations" className="inline-flex items-center gap-2 text-xs font-bold text-ink/65 hover:text-cobalt">
        <ArrowLeft size={16} aria-hidden="true" />All forecasts
      </Link>
      <StockQuoteHeader symbol={symbol} exchange="NSE" quote={quote} updatedAt={updatedAt} live={live} loading={loading} />
      <Suspense fallback={<div role="status" className="surface p-5 text-sm text-ink/65">Loading forecast…</div>}>
        <StockForecastSection symbol={symbol} currentQuote={currentQuote} />
      </Suspense>
    </div>
  )
}

export default function ResearchPage() {
  const [params] = useSearchParams()
  const symbol = params.get('symbol')?.trim().toUpperCase()
  return symbol ? <StockForecastPage key={symbol} symbol={symbol} /> : <ForecastOverview />
}
