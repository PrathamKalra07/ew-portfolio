import { useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, ChartNoAxesCombined, Layers, Newspaper, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { horizonMoveFromVolPct } from '../../lib/predictionsApi'
import { ExploreIllustration, ForecastIllustration, ProfitIllustration, StockIllustration, SwingIllustration, TradeIllustration } from './WelcomeIllustrations'

const referencePrice = 800
const shares = 10
const prices = [800, 804, 799, 810, 804, 812, 809, 816, 813, 820]
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const preciseMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

function ExampleField({ label, value, min, max, step = 1, onChange, display }) {
  return (
    <label className="block text-sm font-semibold">
      <span className="flex items-baseline justify-between gap-3">
        {label}<span className="font-bold tabular-nums text-indigo-200">{display}</span>
      </span>
      <input type="range" className="welcome-slider mt-2 block w-full" value={value} min={min} max={max} step={step}
        onChange={(event) => onChange(Number(event.target.value))} aria-valuetext={display} />
    </label>
  )
}

function Stat({ label, value }) {
  return <div className="welcome-stat"><dt>{label}</dt><dd>{value}</dd></div>
}

function ExampleHeading({ title, children }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h4 className="text-sm font-bold text-white">{title}</h4>
      {children}
    </div>
  )
}

export function StockExample() {
  const [position, setPosition] = useState(prices.length - 1)
  const price = prices[position]
  const change = price - referencePrice
  const movement = change / referencePrice * 100
  const MovementArrow = change < 0 ? ArrowDownRight : ArrowUpRight
  const prefix = change > 0 ? '+' : ''

  return (
    <div className="space-y-4">
      <ExampleHeading title="Example stock quote"><span className="welcome-caption">Prices in INR</span></ExampleHeading>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-4xl font-black tracking-tight tabular-nums">{money.format(price)}</p>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${change < 0 ? 'bg-rose-400/15 text-rose-200' : 'bg-emerald-400/15 text-emerald-200'}`}>
          {change !== 0 && <MovementArrow size={14} aria-hidden="true" />}{prefix}{movement.toFixed(2)}%
        </span>
      </div>
      <StockIllustration prices={prices} position={position} />
      <ExampleField label="Move through the quote history" value={position} min={0} max={prices.length - 1} onChange={setPosition} display={money.format(price)} />
      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Previous close" value={money.format(referencePrice)} />
        <Stat label="Price change" value={`${prefix}${money.format(change)}`} />
      </dl>
      <p className="welcome-formula">({money.format(price)} − {money.format(referencePrice)}) ÷ {money.format(referencePrice)} × 100 = {movement.toFixed(2)}%</p>
    </div>
  )
}

export function ForecastExample() {
  const [actual, setActual] = useState(34)
  const inside = actual >= 15 && actual <= 40
  return (
    <div className="space-y-4">
      <ExampleHeading title="Five-session volatility forecast" />
      <dl className="grid grid-cols-2 gap-2">
        <Stat label="80% forecast range" value="15% to 40%" />
        <Stat label="Median estimate" value="30%" />
      </dl>
      <ForecastIllustration lower={15} median={30} upper={40} actual={actual} />
      <ExampleField label="Try an actual result" value={actual} min={5} max={48} onChange={setActual} display={`${actual}% annualized`} />
      <p className={`text-sm font-bold ${inside ? 'text-emerald-200' : 'text-rose-200'}`} aria-live="polite">
        {inside ? 'Inside range' : 'Outside range'} <span className="font-normal text-indigo-100"> / {Math.abs(actual - 30)} pp absolute error</span>
      </p>
      <p className="welcome-formula">Absolute error = |{actual}% − 30%| = {Math.abs(actual - 30)} percentage points</p>
    </div>
  )
}

export function VolatilityExample() {
  const [annual, setAnnual] = useState(30)
  const swing = horizonMoveFromVolPct(annual)
  const rupees = referencePrice * swing / 100
  return (
    <div className="space-y-4">
      <ExampleHeading title="Convert annualized volatility" />
      <ExampleField label="Annualized volatility" value={annual} min={5} max={80} onChange={setAnnual} display={`${annual}%`} />
      <p className="text-4xl font-black tabular-nums">±{swing.toFixed(2)}%</p>
      <p className="welcome-caption">Approximate five-session swing around an example {money.format(referencePrice)} reference close.</p>
      <SwingIllustration swing={swing} lower={preciseMoney.format(referencePrice - rupees)} upper={preciseMoney.format(referencePrice + rupees)} />
      <p className="welcome-formula">{annual}% × √(5 ÷ 252) ≈ {swing.toFixed(2)}%</p>
    </div>
  )
}

export function TradeExample() {
  const [side, setSide] = useState('Buy')
  const [type, setType] = useState('Market')
  const [preview, setPreview] = useState(false)
  const price = type === 'Market' ? referencePrice : side === 'Buy' ? 795 : 805

  function choose(value, update) {
    setPreview(false)
    update(value)
  }

  return (
    <div className="space-y-4">
      <ExampleHeading title="Practice order ticket" />
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Practice order side">
        {['Buy', 'Sell'].map((item) => <button key={item} type="button" className="welcome-toggle" aria-pressed={side === item} onClick={() => choose(item, setSide)}>{item}</button>)}
      </div>
      <TradeIllustration side={side} preview={preview} />
      <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
        Order type
        <select className="rounded-lg border border-white/25 bg-[#211d46] px-3 py-2 text-xs text-white" value={type} onChange={(event) => choose(event.target.value, setType)}>
          <option>Market</option><option>Limit</option>
        </select>
      </label>
      <dl className="grid grid-cols-2 gap-2">
        <Stat label={type === 'Limit' ? 'Limit price' : 'Reference quote'} value={`${shares} × ${money.format(price)}`} />
        <Stat label="Order value before fees" value={money.format(shares * price)} />
      </dl>
      <button type="button" className="welcome-toggle w-full" onClick={() => setPreview(true)}>Preview practice order</button>
      {preview && (
        <p role="status" className="flex items-start gap-2 text-sm text-emerald-200">
          <Check size={17} className="mt-0.5 shrink-0" aria-hidden="true" />{side} {shares} shares. Practice preview only.
        </p>
      )}
    </div>
  )
}

export function ProfitExample() {
  const [price, setPrice] = useState(840)
  const [sold, setSold] = useState(false)
  const invested = shares * referencePrice
  const gross = shares * (price - referencePrice)
  return (
    <div className="space-y-4">
      <ExampleHeading title="Example holding" />
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Example holding status">
        <button type="button" className="welcome-toggle" aria-pressed={!sold} onClick={() => setSold(false)}>Holding</button>
        <button type="button" className="welcome-toggle" aria-pressed={sold} onClick={() => setSold(true)}>Sold</button>
      </div>
      <ExampleField label={sold ? 'Sale price' : 'Current price'} value={price} min={720} max={900} step={5} onChange={setPrice} display={money.format(price)} />
      <ProfitIllustration invested={invested} value={shares * price} sold={sold} format={money} />
      <p className={`text-sm font-bold ${gross < 0 ? 'text-rose-200' : 'text-emerald-200'}`} aria-live="polite">
        {sold ? 'Realized' : 'Unrealized'} P&amp;L {gross > 0 ? '+' : ''}{money.format(gross)} ({(gross / invested * 100).toFixed(1)}%)
      </p>
      <p className="welcome-formula">10 × ({money.format(price)} − {money.format(referencePrice)}) = {money.format(gross)} before fees and taxes</p>
    </div>
  )
}

const destinations = [
  { to: '/overview', icon: ChartNoAxesCombined, title: 'Overview', detail: 'Market moves and your watchlists' },
  { to: '/recommendations', icon: Layers, title: 'Forecasts', detail: 'Volatility ranges and track record' },
  { to: '/news', icon: Newspaper, title: 'News', detail: 'Coverage by market and instrument' },
  { to: '/portfolio', icon: Wallet, title: 'Portfolio', detail: 'Holdings, positions, orders, and funds' },
]

export function DestinationLinks({ onNavigate }) {
  return (
    <div className="space-y-2">
      <ExploreIllustration />
      {destinations.map(({ to, icon: Icon, title, detail }, index) => (
        <Link key={to} to={to} onClick={onNavigate} className="welcome-destination" style={{ '--stagger': `${index * 45}ms` }}>
          <Icon size={17} className="shrink-0 text-indigo-200" aria-hidden="true" />
          <span className="min-w-0 flex-1"><strong className="block text-sm">{title}</strong><span className="welcome-caption block">{detail}</span></span>
          <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
        </Link>
      ))}
    </div>
  )
}
