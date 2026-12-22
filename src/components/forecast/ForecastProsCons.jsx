import { useEffect, useState } from 'react'
import { ShieldAlert, TrendingUp } from 'lucide-react'
import { getHistoricalCandles } from '../../lib/upstoxRest'

const tradeDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' })
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const pct = (value) => `${value.toFixed(1)}%`

export function recentCandleReturn(candles, asOfDate) {
  const days = new Map()
  for (const candle of candles) {
    if (!Number.isFinite(candle.time.getTime()) || !(candle.close > 0)) continue
    const day = tradeDate.format(candle.time)
    if (day <= asOfDate) days.set(day, candle)
  }
  const dates = [...days.keys()].sort().slice(-6)
  if (dates.length < 6 || dates.at(-1) !== asOfDate) return null
  const window = dates.map((day) => days.get(day))
  if (window.slice(1).some((candle, index) => (
    candle.open > 0 && Math.abs(Math.log(candle.open / window[index].close)) >= Math.log(1.35)
  ))) return null
  return 100 * (window.at(-1).close / window[0].close - 1)
}

function useRecentReturn(forecast) {
  const { symbol, asOfDate, direction } = forecast
  const modeledReturn = direction?.drivers?.return5Pct
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!symbol || !asOfDate || modeledReturn != null) return undefined
    const from = new Date(asOfDate)
    if (!Number.isFinite(from.getTime())) return undefined
    from.setUTCDate(from.getUTCDate() - 21)
    let active = true
    getHistoricalCandles(symbol, { from: from.toISOString().slice(0, 10), to: asOfDate })
      .then((candles) => {
        if (active) setResult({ symbol, asOfDate, value: recentCandleReturn(candles, asOfDate) })
      })
      .catch(() => { /* The forecast still has context when candles are unavailable. */ })
    return () => { active = false }
  }, [symbol, asOfDate, modeledReturn])

  return modeledReturn ?? (result?.symbol === symbol && result?.asOfDate === asOfDate ? result?.value : null)
}

export function forecastConsiderations(forecast, recentReturn) {
  const { direction, predictedVolPct, currentVolPct, close, expectedMove5dPct } = forecast
  const pros = []
  const cons = []
  if (direction?.status === 'available') {
    const evenOdds = pct(direction.upPct) === pct(direction.flatOrLowerPct)
    if (!evenOdds && direction.upPct > direction.flatOrLowerPct) {
      pros.push(['Higher close is favored', `The model puts the chance of finishing above ${close > 0 ? money.format(close) : 'the reference close'} at ${pct(direction.upPct)}.`])
    }
    if (direction.flatOrLowerPct >= 0.05) {
      const favored = !evenOdds && direction.flatOrLowerPct > direction.upPct
      cons.push([favored ? 'Flat or lower close is favored' : 'A flat or lower close remains possible',
        `The model puts that chance at ${pct(direction.flatOrLowerPct)}.`])
    }
    const newsEffect = direction.newsEffectPp
    if (newsEffect >= 0.05) pros.push(['News strengthened the outlook', `Including the indexed coverage raised the estimated chance of a higher close by ${newsEffect.toFixed(1)} percentage points.`])
    if (newsEffect <= -0.05) cons.push(['News weakened the outlook', `Including the indexed coverage lowered the estimated chance of a higher close by ${Math.abs(newsEffect).toFixed(1)} percentage points.`])
  }

  if (Number.isFinite(recentReturn) && Math.abs(recentReturn) >= 0.05) {
    const rising = recentReturn > 0
    const priceAction = [rising ? 'Recent price strength' : 'Recent selling', `The stock ${rising ? 'gained' : 'fell'} ${pct(Math.abs(recentReturn))} over the five recorded sessions through the forecast reference date.`]
    if (rising) pros.push(priceAction)
    else cons.unshift(priceAction)
  }

  if (predictedVolPct != null && currentVolPct != null && pct(predictedVolPct) !== pct(currentVolPct)) {
    const calmer = predictedVolPct < currentVolPct
    const comparison = `Annualized volatility is estimated at ${pct(predictedVolPct)} versus ${pct(currentVolPct)} over the prior 20 sessions.`
    if (calmer) pros.push(['Lower volatility than recent trading', comparison])
    else cons.push(['Bigger swings than recently observed', comparison])
  } else if (expectedMove5dPct > 0) {
    cons.push(['Room for price swings', `The model’s approximate swing scale is ±${pct(expectedMove5dPct)}. Actual moves may be larger.`])
  }
  return { pros, cons }
}

export default function ForecastProsCons({ forecast }) {
  const recentReturn = useRecentReturn(forecast)
  const { pros, cons } = forecastConsiderations(forecast, recentReturn)
  if (!pros.length && !cons.length) return null

  return (
    <section className="border-b border-cobalt/10 px-5 py-5 sm:px-7">
      <h3 className="text-base font-black">Pros &amp; cons</h3>
      <p className="mt-1 text-xs text-ink/65">Based on recent price action, indexed news, and the {forecast.horizonDays}-session forecast.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {[
          { label: 'Pros', context: 'What supports considering an entry or keeping a position', icon: TrendingUp, tone: 'border-teal-600 text-teal-800', items: pros, empty: 'Supportive evidence is limited for this forecast.' },
          { label: 'Cons', context: 'What could favor waiting or reassessing a position', icon: ShieldAlert, tone: 'border-rose-500 text-rose-800', items: cons, empty: 'The available inputs give limited evidence about the downside.' },
        ].map(({ label, context, icon: Icon, tone, items, empty }) => (
          <div key={label} className="ai-highlight p-px">
            <div className={`h-full rounded-lg border-l-[3px] bg-white/80 p-4 ${tone}`}>
              <h4 className="flex items-center gap-2 text-sm font-black">
                <Icon className="h-4 w-4" aria-hidden="true" /> {label}
              </h4>
              <p className="mt-1 text-xs text-ink/65">{context}</p>
              {items.length ? (
                <ul className="mt-2.5 space-y-2.5 text-sm leading-5 text-ink/75">
                  {items.map(([title, detail]) => (
                    <li key={title}><strong className="text-ink">{title}.</strong> {detail}</li>
                  ))}
                </ul>
              ) : <p className="mt-2.5 text-sm text-ink/65">{empty}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
