import { useEffect } from 'react'
import Icon from '../ui/Icon'

export default function ForecastGuideModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forecast-guide-title"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-ink/10 bg-white p-6 shadow-card sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow text-cobalt">Plain-English guide</p>
            <h2 id="forecast-guide-title" className="mt-2 text-2xl font-black tracking-[-.03em]">
              How to read volatility forecasts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-ink/50 hover:bg-ink/10 hover:text-ink"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 space-y-4 text-xs leading-6 text-ink/70">
          <div className="rounded-2xl border border-cobalt/15 bg-lavender/35 p-4">
            <p className="font-black text-ink">1. It forecasts volatility, not a price path</p>
            <p className="mt-1">SmartNifty forecasts the variability of daily returns over the next <strong>5 trading sessions</strong>. It does not predict whether the stock will rise, its closing price, or its highest and lowest prices. This is a risk measure, not a buy/sell signal or a calculated stop-loss level.</p>
          </div>

          <div className="rounded-2xl border border-ink/[.08] bg-cream p-4">
            <p className="font-black text-ink">2. Why the five-day forecast is annualised</p>
            <p className="mt-1">The model measures volatility across the next five daily returns, then expresses that standard deviation at an annual rate to compare it with recent 20-day volatility. A forecast of <strong>27% annualised volatility</strong> is not a prediction of a 27% price move.</p>
            <p className="mt-2 text-ink/60">Dividing by the square root of 252 gives an approximate daily standard deviation. It is not an expected absolute price move or a high/low boundary.</p>
          </div>

          <div className="rounded-2xl border border-ink/[.08] bg-cream p-4">
            <p className="font-black text-ink">3. What the 10th-90th percentile band means</p>
            <p className="mt-1">The band describes uncertainty in <strong>future realised volatility</strong>. Its nominal 80% width does not mean the stock price has an 80% chance of staying between two price levels. Check the separately measured live coverage to see how often realised volatility actually lands inside it.</p>
          </div>

          <div className="rounded-2xl border border-ink/[.08] bg-cream p-4">
            <p className="font-black text-ink">4. Comparing the forecast with recent volatility</p>
            <p className="mt-1">If recent 20-day realised volatility is <strong>44.4%</strong> and the forecast is <strong>27.0%</strong>, the model expects less variable daily returns than recently observed. The percentage change describes <strong>volatility</strong>, not the stock's expected return.</p>
          </div>

          <div className="rounded-2xl border border-ink/[.08] bg-cream p-4">
            <p className="font-black text-ink">5. Tier 1 vs. Tier 2</p>
            <p className="mt-1"><strong>Tier 1</strong> stocks belong to the model&apos;s trained reference set. <strong>Tier 2</strong> stocks are scored outside that set; the reference-set validation may not apply to them. Neither tier label is a probability of being right.</p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-cobalt px-5 py-2.5 text-xs font-black text-white shadow-sm hover:opacity-95"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}
