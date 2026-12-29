import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BriefcaseBusiness, TrendingDown } from 'lucide-react'
import { MIN_RISK_OBSERVATIONS, pairedStats, stressedValueAtRisk, stressPortfolio } from '../../lib/workbenchMetrics'
import { changePct, Metric, missing, money, moveTone, pct, sessionDate, signedMoney, snapshotTime, WorkbenchNotice } from './WorkbenchShared'

const returnPercent = (value) => value == null ? missing : pct(value * 100)
const exposureShare = (value, known) => known > 0 ? pct(value / known * 100) : missing

function HoldingsStatus({ portfolio }) {
  const { status, holdings, error, reload } = portfolio
  if (status === 'idle' || status === 'loading') return <p role="status" className="surface p-6 text-sm">Loading Upstox holdings…</p>
  if (status === 'disconnected' || status === 'error' || !holdings?.entries.length) {
    const title = status === 'disconnected' ? 'Connect Upstox to analyze your holdings' : error ? 'Holdings are unavailable' : 'No NSE or BSE equity holdings'
    return (
      <section className="surface px-6 py-10 text-center">
        <BriefcaseBusiness className="mx-auto h-8 w-8 text-cobalt" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-black">{title}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink/65">{error || 'The Workbench uses your current holdings to calculate exposure and model historical risk.'}</p>
        {status === 'error' ? <button type="button" className="button-primary mt-4" onClick={reload}>Retry</button>
          : <Link className="button-primary mt-4" to="/portfolio">Open Portfolio</Link>}
      </section>
    )
  }
  return null
}

function PortfolioContext({ portfolio }) {
  const { holdings, fetchedAt, risk, status } = portfolio
  const unknown = holdings.entries.filter((entry) => entry.value == null).length
  const review = risk?.details.filter((entry) => entry.needsReview) || []
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink/65">
        <p>Broker snapshot pulled {snapshotTime(fetchedAt)} · NSE/BSE equity holdings</p>
        <button type="button" className="wb-secondary" onClick={portfolio.reload} disabled={status === 'history'}>Refresh holdings</button>
      </div>
      {unknown > 0 && <WorkbenchNotice>{unknown} holdings have no usable broker price. Percentage exposures refer to priced holdings.</WorkbenchNotice>}
      {holdings.excluded > 0 && <p className="text-xs text-ink/65">{holdings.excluded} holdings are outside the NSE/BSE equity analysis.</p>}
      {status === 'history' && <p className="rounded-xl bg-lavender/45 px-4 py-3 text-sm text-ink/75" role="status">Loading completed daily closes for risk calculations…</p>}
      {review.length > 0 && <WorkbenchNotice>Risk history needs review for {review.map((entry) => entry.symbol).join(', ')}. An unusually large price change may reflect a corporate action.</WorkbenchNotice>}
    </>
  )
}

function SectorExposure({ holdings, quotes }) {
  const [selected, setSelected] = useState('')
  const groups = useMemo(() => {
    const sectors = new Map()
    for (const holding of holdings.entries) {
      if (!(holding.value > 0)) continue
      const sector = quotes.get(holding.symbol)?.sector || 'Unclassified'
      const group = sectors.get(sector) || { sector, value: 0, entries: [] }
      group.value += holding.value
      group.entries.push(holding)
      sectors.set(sector, group)
    }
    return [...sectors.values()].sort((a, b) => b.value - a.value)
  }, [holdings, quotes])
  const group = groups.find(({ sector }) => sector === selected)
  return (
    <section className="surface p-4 sm:p-6">
      <h2 className="text-lg font-black">Sector concentration</h2>
      <p className="mt-1 text-sm text-ink/65">Share of priced holdings by sector. Select a sector to see its holdings.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-1">
          {groups.length ? groups.map((item) => (
            <button key={item.sector} type="button" aria-pressed={selected === item.sector}
              onClick={() => setSelected(selected === item.sector ? '' : item.sector)}
              className="block w-full rounded-lg px-2 py-2 text-left hover:bg-lavender/60 aria-pressed:bg-lavender">
              <span className="flex justify-between gap-2 text-xs font-semibold">
                <span>{item.sector}</span><span className="tabular-nums">{exposureShare(item.value, holdings.pricedValue)}</span>
              </span>
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-mist" aria-hidden="true">
                <span className="block h-full rounded-full bg-cobalt/75" style={{ width: `${item.value / holdings.pricedValue * 100}%` }} />
              </span>
            </button>
          )) : <p className="py-3 text-sm text-ink/65">No holdings have a usable price.</p>}
        </div>
        <div className="rounded-xl border border-ink/10 bg-white p-3 sm:p-4">
          <h3 className="text-sm font-bold">{group?.sector || 'Largest holdings'}</h3>
          <div className="mt-2 max-h-72 divide-y divide-ink/10 overflow-auto">
            {(group?.entries || holdings.entries.slice(0, 5)).map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                <Link className="font-bold text-cobalt hover:underline" to={`/stocks/${encodeURIComponent(entry.symbol)}?exchange=${entry.exchange}`}>{entry.symbol} <span className="font-normal text-ink/60">{entry.exchange}</span></Link>
                <span className="tabular-nums">{money(entry.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Correlation({ details }) {
  const [selected, setSelected] = useState(null)
  const entries = details.filter((entry) => entry.returns.size >= MIN_RISK_OBSERVATIONS).slice(0, 10)
  const matrix = entries.map((left) => entries.map((right) => pairedStats(left.returns, right.returns)))
  if (entries.length < 2) return <p className="mt-2 text-sm text-ink/65">At least two holdings with matching daily returns are needed.</p>
  const duplicateSymbols = new Set(entries.filter((left) => entries.some((right) => right.id !== left.id && right.symbol === left.symbol)).map((entry) => entry.symbol))
  const label = (entry) => duplicateSymbols.has(entry.symbol) ? `${entry.symbol} ${entry.exchange}` : entry.symbol
  return (
    <>
      <p className="mt-2 text-xs leading-5 text-ink/65">Up to 10 holdings, largest priced positions first. +1 means the returns moved together. −1 means they moved in opposite directions.</p>
      <div className="mt-3 overflow-x-auto pb-1">
        <table className="w-max border-separate border-spacing-1 text-[11px]">
          <thead><tr><th scope="col"><span className="sr-only">Holding</span></th>{entries.map((entry) => <th scope="col" key={entry.id} className="px-1">{label(entry)}</th>)}</tr></thead>
          <tbody>
            {entries.map((entry, i) => (
              <tr key={entry.id}><th scope="row" className="pr-2 text-right">{label(entry)}</th>
                {entries.map((other, j) => {
                  const { correlation, count } = matrix[i][j]
                  const tint = correlation == null ? '#f2f3f8' : correlation >= 0 ? `rgba(83,68,215,${correlation * .35 + .07})` : `rgba(239,117,79,${-correlation * .32 + .07})`
                  const text = correlation == null ? missing : correlation.toFixed(2)
                  const description = `${label(entry)} and ${label(other)}: ${text} · ${count} matched returns`
                  return <td key={other.id}><button type="button" aria-label={description} title={description} onClick={() => setSelected(description)}
                    className="h-9 min-w-[3.4rem] rounded px-1 font-bold tabular-nums hover:ring-1 hover:ring-cobalt" style={{ background: tint }}>{text}</button></td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && <p className="mt-2 text-xs font-semibold" role="status">{selected}</p>}
    </>
  )
}

function DrawdownHeatmap({ risk }) {
  const [selected, setSelected] = useState(null)
  if (!risk?.path.length) return <p className="mt-2 text-sm text-ink/65">Drawdown needs more aligned daily returns.</p>
  const dates = risk.path.slice(-20).map((point) => point.date)
  const rows = [
    { id: 'portfolio', label: 'Covered holdings', path: risk.path },
    ...risk.details.filter((detail) => detail.drawdowns.length).slice(0, 6).map((detail) => ({
      id: detail.id, label: detail.symbol, path: detail.drawdowns,
    })),
  ]
  return (
    <>
      <p className="mt-2 text-xs leading-5 text-ink/65">Distance below the prior peak. Each column is a session in the aligned portfolio window. Darker cells show deeper declines.</p>
      <div className="mt-3 overflow-x-auto pb-1">
        <table className="w-max border-separate border-spacing-1 text-[11px]">
          <thead><tr><th scope="col"><span className="sr-only">Holding</span></th>{dates.map((date) => <th scope="col" key={date} title={sessionDate(date)} className="min-w-[1.5rem]">{Number(date.slice(-2))}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ id, label, path }) => {
              const points = new Map(path.map(({ date, value }) => [date, value]))
              return (
                <tr key={id}><th scope="row" className="whitespace-nowrap pr-2 text-right">{label}</th>
                  {dates.map((date) => {
                    const value = points.get(date)
                    const description = `${label}, ${sessionDate(date)}: ${returnPercent(value)} from peak`
                    const tint = value == null ? '#f2f3f8' : `rgba(209,55,91,${Math.min(.85, -value * 5) + .08})`
                    return <td key={date}><button type="button" aria-label={description} title={description} onClick={() => setSelected(description)}
                      className="block h-7 w-6 rounded border border-ink/10 hover:ring-1 hover:ring-cobalt" style={{ background: tint }} /></td>
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink/65">{sessionDate(dates[0])} to {sessionDate(dates.at(-1))}</p>
      {selected && <p className="mt-2 text-xs font-semibold" role="status">{selected}</p>}
    </>
  )
}

export function WorkbenchPortfolioRisk({ portfolio, quotes }) {
  const { risk, holdings, status } = portfolio
  if (!holdings?.entries.length || status === 'loading') return <HoldingsStatus portfolio={portfolio} />
  const varValue = risk?.varRate == null ? null : risk.varRate * risk.coveredValue
  return (
    <div className="space-y-5">
      <PortfolioContext portfolio={portfolio} />
      {risk && risk.sampleSize < MIN_RISK_OBSERVATIONS && <WorkbenchNotice>Only {risk.sampleSize} aligned daily returns were available. Historical portfolio VaR and drawdown need at least {MIN_RISK_OBSERVATIONS}.</WorkbenchNotice>}
      {risk && !risk.marketObservations && <WorkbenchNotice>Nifty 50 history is unavailable. Beta and market-shock estimates are unavailable.</WorkbenchNotice>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Priced holdings" value={holdings.pricedValue ? money(holdings.pricedValue) : missing} detail={`${holdings.entries.filter((row) => row.value > 0).length} holdings with a broker price`} />
        <Metric label="Beta vs. Nifty 50" value={risk?.beta?.toFixed(2) ?? missing} detail={risk?.beta == null ? 'Sensitivity to daily index moves' : `1.0 means similar sensitivity · ${risk.betaObservations} matched days`} />
        <Metric label="1-day historical VaR (95%)" value={money(varValue)} detail={varValue == null ? 'Loss threshold from daily returns' : `${returnPercent(risk.varRate)} of covered holdings`} />
        <Metric label="Maximum drawdown" value={returnPercent(risk?.drawdown)} detail="Largest peak-to-trough decline in the historical simulation" />
      </div>
      {risk && <p className="text-xs leading-5 text-ink/65">Historical metrics apply current weights to daily price returns. The sample includes {exposureShare(risk.coveredValue, holdings.pricedValue)} of priced value and {risk.sampleSize} matched daily returns{risk.lastDate && ` through ${sessionDate(risk.lastDate)}`}. The 95% VaR estimates a loss threshold from the worst 5% of daily returns.</p>}
      <SectorExposure holdings={holdings} quotes={quotes} />
      {risk && (
        <div className="grid gap-4">
          <details className="surface p-4 sm:p-6"><summary className="cursor-pointer font-bold">Correlation matrix</summary><Correlation details={risk.details} /></details>
          <details className="surface p-4 sm:p-6"><summary className="cursor-pointer font-bold">Drawdown heatmap</summary><DrawdownHeatmap risk={risk} /></details>
        </div>
      )}
    </div>
  )
}

export function WorkbenchStress({ portfolio }) {
  const [move, setMove] = useState(-5)
  const [volatility, setVolatility] = useState(2)
  const { risk, holdings, status } = portfolio
  if (!holdings?.entries.length || status === 'loading') return <HoldingsStatus portfolio={portfolio} />
  const scenario = stressPortfolio(risk?.details || [], move / 100)
  const scaledVar = stressedValueAtRisk(risk?.varRate, risk?.coveredValue, volatility)
  const baselineVar = risk?.varRate == null ? null : risk.varRate * risk.coveredValue
  const impactPct = scenario.value > 0 ? scenario.pnl / scenario.value * 100 : null
  const largest = Math.abs(scenario.rows[0]?.impact || 0)
  return (
    <div className="space-y-5">
      <PortfolioContext portfolio={portfolio} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section className="surface p-4 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-black"><TrendingDown size={19} className="text-cobalt" aria-hidden="true" /> Scenario settings</h2>
          <label className="mt-5 block text-sm font-semibold">
            <span className="flex justify-between gap-2">Nifty 50 move <strong>{changePct(move)}</strong></span>
            <input className="mt-3 w-full accent-cobalt" type="range" min="-15" max="15" step=".5" value={move}
              onChange={(event) => setMove(Number(event.target.value))} aria-valuetext={changePct(move)} />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {[-10, -5, 0, 5].map((value) => <button key={value} type="button" className="wb-secondary aria-pressed:bg-lavender"
              aria-pressed={move === value} onClick={() => setMove(value)}>{changePct(value)}</button>)}
          </div>
          <label className="mt-6 block text-sm font-semibold">
            <span className="flex justify-between gap-2">Volatility multiplier <strong>{volatility.toFixed(1)}×</strong></span>
            <input className="mt-3 w-full accent-cobalt" type="range" min="1" max="3" step=".1" value={volatility}
              onChange={(event) => setVolatility(Number(event.target.value))} aria-valuetext={`${volatility.toFixed(1)} times`} />
          </label>
          <p className="mt-4 text-xs leading-5 text-ink/65">Market impact uses each stock’s historical beta. The volatility multiplier scales historical VaR with the same weights and correlations. Estimated losses are capped at the value of the holdings.</p>
        </section>
        <section className="rounded-2xl bg-[#26204e] p-4 text-white shadow-card sm:p-6" aria-label="Scenario results">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black">Estimated impact</h2><span className="text-xs font-semibold text-indigo-200">Illustrative scenario</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/20 bg-white/10 p-3">
              <p className="text-xs font-semibold text-indigo-100">Market shock P&amp;L</p>
              <p className={`mt-1 break-words text-2xl font-black tabular-nums ${scenario.pnl < 0 ? 'text-rose-200' : 'text-emerald-200'}`}>{signedMoney(scenario.pnl)}</p>
              <p className="mt-1 text-xs leading-5 text-indigo-100">{impactPct == null ? 'Requires matched Nifty 50 history' : `${changePct(impactPct)} on ${exposureShare(scenario.value, holdings.pricedValue)} of priced value`}</p>
            </div>
            <div className="rounded-xl border border-white/20 bg-white/10 p-3">
              <p className="text-xs font-semibold text-indigo-100">Stressed 1-day VaR (95%)</p>
              <p className="mt-1 break-words text-2xl font-black tabular-nums">{money(scaledVar)}</p>
              <p className="mt-1 text-xs leading-5 text-indigo-100">{scaledVar == null ? 'Requires aligned portfolio returns' : `From ${money(baselineVar)} · covers ${exposureShare(risk.coveredValue, holdings.pricedValue)} of priced value`}</p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-indigo-100">Market shock P&amp;L and stressed VaR answer separate questions. The figures are shown individually.</p>
        </section>
      </div>
      <section className="surface p-4 sm:p-6">
        <h2 className="text-lg font-black">What drives the market impact</h2>
        <p className="mt-1 text-sm text-ink/65">Holdings with usable beta, ordered by size of the estimated change.</p>
        {scenario.rows.length ? (
          <div className="mt-3 max-h-[26rem] divide-y divide-ink/10 overflow-auto">
            {scenario.rows.map((row) => (
              <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 py-3 sm:grid-cols-[8rem_minmax(0,1fr)_9rem] sm:items-center">
                <p className="font-bold">{row.symbol}<span className="mt-0.5 block text-xs font-normal text-ink/65">Beta {row.beta.toFixed(2)}</span></p>
                <div className="order-3 col-span-2 h-2 overflow-hidden rounded-full bg-mist sm:order-none sm:col-span-1" aria-hidden="true">
                  <div className={`h-full rounded-full ${row.impact < 0 ? 'bg-rose-500/65' : 'bg-emerald-500/65'}`} style={{ width: `${largest ? Math.abs(row.impact) / largest * 100 : 0}%` }} />
                </div>
                <span className={`text-right text-sm font-bold tabular-nums ${moveTone(row.impact)}`}>{signedMoney(row.impact)}</span>
              </div>
            ))}
          </div>
        ) : <p className="mt-3 text-sm text-ink/65">Market impact is unavailable until holdings can be matched to the Nifty 50.</p>}
      </section>
    </div>
  )
}
