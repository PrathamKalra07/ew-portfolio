import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, CircleHelp, SlidersHorizontal, Telescope, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { horizonMoveFromVolPct } from '../../lib/predictionsApi'
import { stressedValueAtRisk, stressPortfolio } from '../../lib/workbenchMetrics'
import { changePct, money, pct, signedMoney } from './WorkbenchShared'
import './WorkbenchGuide.css'

const sampleValue = 100000
const sampleSectors = [
  { name: 'Banking', share: 60 },
  { name: 'IT', share: 25 },
  { name: 'Other sectors', share: 15 },
]

function ScreenerExample() {
  const [volatility, setVolatility] = useState(30)
  const swing = horizonMoveFromVolPct(volatility, 5)
  const referencePrice = 1000
  return (
    <>
      <p className="wb-guide-label">Try a volatility estimate</p>
      <div className="wb-guide-choice" role="group" aria-label="Example annualized volatility">
        {[30, 45].map((value) => (
          <button type="button" key={value} aria-pressed={volatility === value} onClick={() => setVolatility(value)}>{pct(value, 0)}</button>
        ))}
      </div>
      <div className="wb-guide-result" aria-live="polite">
        <p className="wb-guide-label">Approximate five-session swing</p>
        <p className="wb-guide-number">±{pct(swing)}</p>
        <p>At a {money(referencePrice)} reference price, that’s roughly {money(referencePrice * swing / 100)} either way. Larger moves are possible.</p>
      </div>
    </>
  )
}

function RiskExample() {
  const [sector, setSector] = useState(sampleSectors[0])
  return (
    <>
      <p className="wb-guide-label">Tap a sector in a ₹1 lakh sample portfolio</p>
      <div className="mt-2 space-y-1" role="group" aria-label="Example sectors">
        {sampleSectors.map((item) => (
          <button key={item.name} type="button" className="wb-guide-sector" aria-pressed={item === sector} onClick={() => setSector(item)}>
            <span className="flex justify-between gap-2"><span>{item.name}</span><strong>{item.share}%</strong></span>
            <span className="wb-guide-bar" aria-hidden="true"><span style={{ width: `${item.share}%` }} /></span>
          </button>
        ))}
      </div>
      <div className="wb-guide-result" aria-live="polite">
        <p className="wb-guide-label">Value exposed to {sector.name.toLowerCase()}</p>
        <p className="wb-guide-number">{money(sampleValue * sector.share / 100)}</p>
      </div>
    </>
  )
}

function StressExample() {
  const [move, setMove] = useState(-5)
  const [multiplier, setMultiplier] = useState(2)
  const { pnl } = stressPortfolio([{ value: sampleValue, beta: 1.2 }], move / 100)
  const varRate = .02
  const baseline = varRate * sampleValue
  const stressed = stressedValueAtRisk(varRate, sampleValue, multiplier)
  return (
    <>
      <label className="wb-guide-label block">
        <span className="flex justify-between gap-2"><span>Change the Nifty 50 move</span><strong className="text-white">{changePct(move)}</strong></span>
        <input type="range" className="mt-3 w-full accent-indigo-300" min="-15" max="15" step="0.5" value={move} aria-label="Example Nifty 50 move"
          aria-valuetext={changePct(move)} onChange={(event) => setMove(Number(event.target.value))} />
      </label>
      <div className="wb-guide-result" aria-live="polite">
        <p className="wb-guide-label">Estimated change in portfolio value</p>
        <p className={`wb-guide-number ${pnl < 0 ? 'text-rose-200' : pnl > 0 ? 'text-emerald-200' : ''}`}>{signedMoney(pnl)}</p>
        <p>Sample holdings worth {money(sampleValue)}, with beta of 1.2.</p>
      </div>
      <label className="wb-guide-label mt-4 block">
        <span className="flex justify-between gap-2"><span>Change the volatility multiplier</span><strong className="text-white">{multiplier.toFixed(1)}×</strong></span>
        <input type="range" className="mt-3 w-full accent-indigo-300" min="1" max="3" step=".1" value={multiplier} aria-label="Example volatility multiplier"
          aria-valuetext={`${multiplier.toFixed(1)} times`} onChange={(event) => setMultiplier(Number(event.target.value))} />
      </label>
      <div className="wb-guide-result" aria-live="polite">
        <p className="wb-guide-label">Stressed one-day loss threshold (95% VaR)</p>
        <p className="wb-guide-number">{money(stressed)}</p>
        <p>Scaled from {money(baseline)} at 1× volatility.</p>
      </div>
    </>
  )
}

const topics = [
  {
    label: 'Screener', icon: Telescope, to: '/workbench',
    title: 'Turn a forecast into a shortlist',
    intro: 'Filter by sector, volatility, or estimated turnover to find stocks worth a closer look.',
    action: 'Save your filters as a screen that updates as data changes. Use the checkboxes to save individual stocks to a watchlist.',
    Example: ScreenerExample,
  },
  {
    label: 'Portfolio risk', icon: ChartNoAxesCombined, to: '/workbench?view=risk',
    title: 'See where your money is exposed',
    intro: 'Connect Upstox from Portfolio, then open Portfolio risk. Tap a sector bar to see which holdings make up that share.',
    action: 'Check the coverage figure before reading beta or historical loss estimates. It shows how much of your priced holdings the calculation includes.',
    Example: RiskExample,
  },
  {
    label: 'Stress test', icon: SlidersHorizontal, to: '/workbench?view=stress',
    title: 'Test a market drop before it happens',
    intro: 'Move the Nifty 50 slider to estimate how your holdings might respond. Check which holdings drive the result.',
    action: 'Use the volatility slider to see how the historical loss threshold changes as swings get larger. Read that figure separately from the estimated change in value.',
    Example: StressExample,
  },
]

function WorkbenchGuide({ onDismiss, launcher }) {
  const dialogRef = useRef(null)
  const scrollRef = useRef(null)
  const headingId = useId()
  const [step, setStep] = useState(0)
  const topic = topics[step]
  const { Example } = topic

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])

  function dismiss() {
    dialogRef.current.close()
    launcher.current?.focus({ preventScroll: true })
    onDismiss()
  }

  function openStep(index) {
    setStep(index)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }

  return (
    <dialog ref={dialogRef} className="wb-guide" aria-labelledby={headingId}
      onCancel={(event) => { event.preventDefault(); dismiss() }}
      onClick={(event) => { if (event.target === event.currentTarget) dismiss() }}>
      <div className="wb-guide-shell">
        <header className="wb-guide-header">
          <h2 id={headingId} className="text-lg font-black leading-tight tracking-tight sm:text-2xl">How to use the Workbench</h2>
          <button type="button" className="wb-secondary" aria-label="Close Workbench guide" onClick={dismiss}><X size={18} aria-hidden="true" /></button>
        </header>
        <nav className="wb-guide-topics" aria-label="Workbench guide topics">
          {topics.map(({ label, icon: Icon }, index) => (
            <button key={label} type="button" aria-current={index === step ? 'step' : undefined} onClick={() => openStep(index)}>
              <Icon size={16} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
        <div className="wb-guide-scroll" ref={scrollRef}>
          <div className="wb-guide-content" key={topic.label}>
            <section>
              <h3 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">{topic.title}</h3>
              <p className="mt-3 text-sm leading-6 text-ink/75">{topic.intro}</p>
              <p className="mt-3 text-sm leading-6 text-ink/75">{topic.action}</p>
            </section>
            <section className="wb-guide-example" aria-label="Interactive example with sample data">
              <p className="mb-3 text-xs font-bold text-indigo-200">Sample data</p>
              <Example />
            </section>
          </div>
        </div>
        <footer className="wb-guide-footer">
          <div className="flex items-center gap-2">
            {step > 0 && <button type="button" className="wb-secondary" aria-label="Previous topic" onClick={() => openStep(step - 1)}><ArrowLeft size={16} aria-hidden="true" /></button>}
            <span className="text-xs font-semibold text-ink/65" aria-live="polite">{step + 1} of {topics.length}<span className="sr-only">, {topic.label}</span></span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className="wb-secondary" to={topic.to} onClick={dismiss}>Open {topic.label.toLowerCase()}</Link>
            {step < topics.length - 1 && <button type="button" className="button-primary gap-1" onClick={() => openStep(step + 1)}>Next <ArrowRight size={16} aria-hidden="true" /></button>}
          </div>
        </footer>
      </div>
    </dialog>
  )
}

export default function WorkbenchGuideEntry({ account }) {
  const storageKey = `smartnifty.workbench.guide.v1:${account}`
  const launcher = useRef(null)
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(storageKey) !== 'seen' }
    catch { return true }
  })

  function dismissGuide() {
    setOpen(false)
    try { localStorage.setItem(storageKey, 'seen') }
    catch { /* Dismissal still applies to the current visit. */ }
  }

  return (
    <>
      <button ref={launcher} type="button" className="wb-secondary" onClick={() => setOpen(true)}><CircleHelp size={16} aria-hidden="true" /> Workbench guide</button>
      {open && <WorkbenchGuide launcher={launcher} onDismiss={dismissGuide} />}
    </>
  )
}
