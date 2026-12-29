import { reconcilePortfolio } from './portfolioState.js'

export const MIN_RISK_OBSERVATIONS = 40
const LOOKBACK = 60
const indiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' })
const equityKey = /^(NSE|BSE)_EQ\|/

export const finite = (value) => value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null
const total = (values) => values.reduce((sum, value) => sum + value, 0)
const mean = (values) => total(values) / values.length

export function sectorQuotes(sectors) {
  return new Map((sectors || []).flatMap((sector) => (sector.stocks || []).map((stock) => {
    const price = finite(stock.price)
    const volume = finite(stock.volume)
    // Last price times traded shares estimates turnover. It is not exchange-reported turnover.
    return [stock.symbol, {
      name: stock.name, sector: sector.name, movePct: finite(stock.change_percent),
      turnoverCr: price > 0 && volume != null && volume >= 0 ? price * volume / 1e7 : null,
    }]
  })))
}

export function equityHoldings(portfolio) {
  const { holdings } = reconcilePortfolio(portfolio.holdings || [], portfolio.positions || [])
  const groups = new Map()
  let excluded = 0
  for (const row of holdings) {
    const id = row.instrument_token || row.instrument_key || ''
    const symbol = String(row.trading_symbol || row.tradingsymbol || row.symbol || '').toUpperCase().replace(/-EQ$/, '')
    if (!equityKey.test(id) || !symbol) {
      excluded += 1
      continue
    }
    const price = finite(row.last_price) > 0 ? finite(row.last_price) : finite(row.close_price)
    const entry = groups.get(id) || { id, symbol, exchange: id.slice(0, 3), quantity: 0, value: 0, priced: true }
    entry.quantity += Number(row.quantity)
    if (price > 0) entry.value += Number(row.quantity) * price
    else entry.priced = false
    groups.set(id, entry)
  }
  const entries = [...groups.values()].map((entry) => ({ ...entry, value: entry.priced ? entry.value : null }))
    .sort((a, b) => (b.value || 0) - (a.value || 0) || a.symbol.localeCompare(b.symbol))
  return { entries, excluded, pricedValue: total(entries.map((entry) => entry.value ?? 0)) }
}

export function closeSeries(candles) {
  return new Map(candles.filter(({ close, time }) => Number.isFinite(close) && close > 0 && Number.isFinite(time.getTime()))
    .map(({ time, close }) => [indiaDate.format(time), close]))
}

function dailyReturns(closes, dates) {
  const returns = new Map()
  let needsReview = false
  for (let i = 1; i < dates.length; i += 1) {
    const before = closes.get(dates[i - 1])
    const after = closes.get(dates[i])
    if (!(before > 0 && after > 0)) continue
    const change = after / before - 1
    // The candle endpoint does not identify adjusted closes. Flag large breaks for review.
    if (Math.abs(change) >= 0.35) needsReview = true
    returns.set(dates[i], change)
  }
  return needsReview ? { returns: new Map(), needsReview } : { returns, needsReview }
}

export function pairedStats(left, right) {
  const pairs = [...left].filter(([date]) => right.has(date)).map(([date, value]) => [value, right.get(date)])
  if (pairs.length < MIN_RISK_OBSERVATIONS) return { count: pairs.length, beta: null, correlation: null }
  const avgLeft = mean(pairs.map(([value]) => value))
  const avgRight = mean(pairs.map(([, value]) => value))
  let cross = 0
  let x2 = 0
  let y2 = 0
  for (const [x, y] of pairs) {
    cross += (x - avgLeft) * (y - avgRight)
    x2 += (x - avgLeft) ** 2
    y2 += (y - avgRight) ** 2
  }
  return {
    count: pairs.length,
    beta: y2 > 0 ? cross / y2 : null,
    correlation: x2 > 0 && y2 > 0 ? Math.max(-1, Math.min(1, cross / Math.sqrt(x2 * y2))) : null,
  }
}

function drawdowns(returns) {
  let wealth = 1
  let peak = 1
  return [...returns].map(([date, change]) => {
    wealth *= 1 + change
    peak = Math.max(peak, wealth)
    return { date, value: wealth / peak - 1 }
  })
}

export function analyzePortfolio(holdings, histories, indexCloses = new Map()) {
  // Union the observed dates to keep a stock's missing close from turning into a multi-day return.
  const dates = [...new Set([...indexCloses.keys(), ...[...histories.values()].flatMap((series) => [...series.keys()])])]
    .sort().slice(-(LOOKBACK + 1))
  const market = dailyReturns(indexCloses, dates).returns
  const details = holdings.entries.map((holding) => {
    const history = dailyReturns(histories.get(holding.id) || new Map(), dates)
    return {
      ...holding,
      ...history,
      beta: pairedStats(history.returns, market).beta,
      drawdowns: history.returns.size >= MIN_RISK_OBSERVATIONS ? drawdowns(history.returns) : [],
    }
  })
  const covered = details.filter((entry) => entry.value > 0 && entry.returns.size >= MIN_RISK_OBSERVATIONS)
  const coveredValue = total(covered.map((entry) => entry.value))
  const portfolioReturns = new Map(dates.slice(1)
    .filter((date) => covered.length && covered.every((entry) => entry.returns.has(date)))
    .map((date) => [date, total(covered.map((entry) => entry.returns.get(date) * entry.value)) / coveredValue]))
  const sample = [...portfolioReturns.values()].sort((a, b) => a - b)
  const enough = sample.length >= MIN_RISK_OBSERVATIONS
  const tail = sample[Math.ceil(sample.length * .05) - 1]
  const path = enough ? drawdowns(portfolioReturns) : []
  const benchmark = pairedStats(portfolioReturns, market)
  return {
    details, coveredValue, sampleSize: sample.length, lastDate: [...portfolioReturns.keys()].at(-1),
    varRate: enough ? Math.max(0, -tail) : null,
    beta: benchmark.beta,
    betaObservations: benchmark.count,
    path,
    drawdown: path.length ? Math.min(...path.map((point) => point.value)) : null,
    marketObservations: market.size,
  }
}

export function stressPortfolio(details, marketMove) {
  const rows = details.filter((entry) => entry.value > 0 && Number.isFinite(entry.beta)).map((entry) => ({
    ...entry, impact: entry.value * Math.max(-1, entry.beta * marketMove),
  })).sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
  return { rows, value: total(rows.map((row) => row.value)), pnl: rows.length ? total(rows.map((row) => row.impact)) : null }
}

export function stressedValueAtRisk(varRate, coveredValue, multiplier) {
  return varRate == null ? null : Math.min(1, varRate * multiplier) * coveredValue
}
