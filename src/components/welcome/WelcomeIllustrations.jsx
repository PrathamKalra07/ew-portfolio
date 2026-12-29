import { ArrowDownToLine, ArrowUpFromLine, ChartNoAxesCombined, Layers, Newspaper, ReceiptText, Wallet } from 'lucide-react'
import { LineChart } from '../dashboard/Charts'

export function StockIllustration({ prices, position }) {
  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  const x = (12 + (600 - 24) * position / (prices.length - 1)) / 600 * 100
  const y = (12 + (180 - 24) * (maximum - prices[position]) / (maximum - minimum)) / 180 * 100

  return (
    <div className="welcome-market-plot" style={{ '--point-x': `${x}%`, '--point-y': `${y}%` }}>
      <div className="welcome-chart">
        <LineChart values={prices} label="Illustrative stock price history" />
      </div>
      <div className="welcome-market-crosshair" aria-hidden="true" />
      <span className="welcome-market-dot" aria-hidden="true" />
    </div>
  )
}

export function ForecastIllustration({ lower, median, upper, actual }) {
  const inRange = actual >= lower && actual <= upper
  return (
    <div
      className="welcome-range-picture"
      role="img"
      aria-label={`Forecast band ${lower} to ${upper} percent, median ${median} percent, actual ${actual} percent`}
      style={{ '--band-left': `${lower * 2}%`, '--band-right': `${upper * 2}%`, '--median': `${median * 2}%`, '--actual': `${actual * 2}%` }}
    >
      <div className="welcome-range-bg" />
      <div className="welcome-range-band" />
      <span className="welcome-range-median" />
      <span className={`welcome-range-result ${inRange ? 'welcome-gain' : 'welcome-loss'}`} />
      <div className="welcome-range-labels" aria-hidden="true">
        <span style={{ left: 'var(--band-left)' }}>{lower}%</span>
        <span style={{ left: 'var(--median)' }}>{median}%</span>
        <span style={{ left: 'var(--band-right)' }}>{upper}%</span>
      </div>
    </div>
  )
}

export function SwingIllustration({ swing, lower, upper }) {
  return (
    <div className="welcome-swing-picture" style={{ '--span': `${swing / 12 * 42}%` }}>
      <div className="welcome-swing-dial" aria-hidden="true">
        <span className="welcome-swing-band" />
        <span className="welcome-swing-cap welcome-swing-cap--left" />
        <span className="welcome-swing-cap welcome-swing-cap--right" />
        <span className="welcome-swing-center" />
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <div className="welcome-stat"><dt>Lower illustration</dt><dd>{lower}</dd></div>
        <div className="welcome-stat text-right"><dt>Upper illustration</dt><dd>{upper}</dd></div>
      </dl>
    </div>
  )
}

export function TradeIllustration({ side, preview }) {
  const buy = side === 'Buy'
  const Direction = buy ? ArrowDownToLine : ArrowUpFromLine
  return (
    <div className="welcome-trade-picture" data-side={side.toLowerCase()} aria-hidden="true">
      <span className="welcome-trade-station"><ReceiptText size={19} />Order ticket</span>
      <div className="welcome-trade-track">
        <span className="welcome-trade-arrow">{buy ? '\u2192' : '\u2190'}</span>
        {preview && <span className="welcome-trade-token"><Direction size={14} /></span>}
      </div>
      <span className="welcome-trade-station"><Wallet size={19} />Holding</span>
    </div>
  )
}

export function ProfitIllustration({ invested, value, sold, format }) {
  return (
    <dl className="welcome-profit-picture">
      <div>
        <dt>Cost of 10 shares</dt><dd>{format.format(invested)}</dd>
        <span className="welcome-profit-track" aria-hidden="true">
          <span style={{ '--bar-width': `${invested / 9000 * 100}%` }} />
        </span>
      </div>
      <div>
        <dt>{sold ? 'Sale proceeds' : 'Market value'}</dt><dd>{format.format(value)}</dd>
        <span className="welcome-profit-track" aria-hidden="true">
          <span className={value < invested ? 'welcome-loss' : 'welcome-gain'} style={{ '--bar-width': `${value / 9000 * 100}%` }} />
        </span>
      </div>
    </dl>
  )
}

export function ExploreIllustration() {
  return (
    <div className="welcome-explore-picture" aria-hidden="true">
      <span><ChartNoAxesCombined size={15} /></span><span><Layers size={22} /></span><span><Newspaper size={15} /></span>
    </div>
  )
}
