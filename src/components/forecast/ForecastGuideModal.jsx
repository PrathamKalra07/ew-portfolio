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
            <h2 id="forecast-guide-title" className="mt-2 text-2xl font-black tracking-[-.03em]">
              How to read the two forecasts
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
            <p className="font-black text-ink">Volatility measures the size of fluctuations</p>
            <p className="mt-1">The model estimates how much daily returns will vary over the next <strong>five trading sessions</strong>. Annualized volatility expresses that estimate on a yearly scale so you can compare it with the observed 20-session figure.</p>
            <p className="mt-2">The <strong>± swing</strong> is the annualized median multiplied by √(forecast sessions ÷ 252). It describes the approximate size of a move in either direction. Actual moves can exceed that scale.</p>
          </div>

          <div className="rounded-2xl border border-ink/[.08] bg-cream p-4">
            <p className="font-black text-ink">The range describes uncertainty in volatility</p>
            <p className="mt-1">The median is the model’s midpoint estimate. The 10th and 90th percentiles mark a modeled range for volatility. Live coverage measures how often the actual volatility falls inside that range.</p>
          </div>

          <div className="rounded-2xl border border-ink/[.08] bg-cream p-4">
            <p className="font-black text-ink">Direction estimates where the final close lands</p>
            <p className="mt-1">If the higher-close probability is <strong>45%</strong>, the model estimates a 45% chance the stock finishes above its reference close and a 55% chance it finishes flat or lower. The probabilities describe the closing outcome. Forecast accuracy measures performance across past outcomes.</p>
          </div>

          <div className="rounded-2xl border border-ink/[.08] bg-cream p-4">
            <p className="font-black text-ink">The two explanations measure different outputs</p>
            <p className="mt-1">Volatility drivers show how individual inputs moved the median from the model baseline. News impact comes from running the direction model with and without its news inputs. It measures the news inputs’ combined effect on the higher-close probability.</p>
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
