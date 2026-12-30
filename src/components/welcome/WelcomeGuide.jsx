import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, Gauge, Layers, ListChecks, Receipt, Wallet, X } from 'lucide-react'
import { DestinationLinks, ForecastExample, ProfitExample, StockExample, TradeExample, VolatilityExample } from './WelcomeExamples'
import './WelcomeGuide.css'

const lessons = [
  {
    label: 'Stocks', icon: ChartNoAxesCombined, title: 'Follow the stocks you care about',
    intro: 'Use market search or your watchlist to open a stock page. See its latest quote, price chart, and related news in one place.',
    points: [
      ['Last traded price (LTP)', 'The price of the most recent trade. Check the timestamp to see how current the quote is.'],
      ['Daily change', 'Compare the latest price with the previous close. Add stocks to a watchlist to follow them together.'],
    ],
    Example: StockExample,
  },
  {
    label: 'Predictions', icon: Layers, title: 'Read a five-session forecast',
    intro: 'Open Forecasts and choose a stock. The model estimates how much its price could fluctuate over the next five trading sessions.',
    points: [
      ['Median and 80% range', 'The median is the middle estimate. The lower and upper bounds describe uncertainty around realized volatility.'],
      ['Track record', 'After five verified closes, the app checks whether actual volatility was inside the range. Coverage is the share of completed forecasts that landed inside.'],
      ['Close direction', 'Where available, a separate probability estimates whether the final close will be higher than the reference close.'],
    ],
    Example: ForecastExample,
  },
  {
    label: 'Volatility', icon: Gauge, title: 'Turn volatility into a price scale',
    intro: 'Volatility measures how much daily returns fluctuate. The app quotes it on an annualized scale, so you can compare stocks on the same basis.',
    points: [
      ['Approximate five-session swing', 'Multiply annualized volatility by the square root of 5 divided by 252. Multiply that swing by the reference price to express it in rupees.'],
      ['Realized volatility', 'Take the sample standard deviation of the five daily log returns and multiply by the square root of 252.'],
      ['How to use it', 'The swing shows the approximate size of a move either way. Prices can move beyond that scale.'],
    ],
    Example: VolatilityExample,
  },
  {
    label: 'Buy & sell', icon: Receipt, title: 'Preview a buy or sell order',
    intro: 'Connect Upstox in Portfolio. On a stock page or position, choose Trade to open the order ticket.',
    points: [
      ['Choose a side and quantity', 'Select Buy or Sell and check the share quantity and product. A sell can require broker authorization.'],
      ['Market or limit', 'A market order seeks an available price, which can differ from the quote. A limit order sets your worst acceptable price and may remain unfilled.'],
      ['Review and track', 'Review the actual order ticket before submitting it. Open Portfolio to check whether it filled, is pending, or was rejected.'],
    ],
    source: ['Upstox order types', 'https://upstox.com/learning-center/share-market/what-are-the-types-of-share-trading-orders/article-329/'],
    Example: TradeExample,
  },
  {
    label: 'Profit & loss', icon: Wallet, title: 'Work out profit or loss',
    intro: 'Portfolio shows your holdings, open positions, available funds, and P&L from your connected account.',
    points: [
      ['Profit or loss for a long holding', 'Multiply the share quantity by the difference between the current or sale price and the average buy price.'],
      ['Unrealized vs. realized', 'An open holding has an unrealized gain or loss that changes with the quote. Realized P&L uses the price at which the shares actually sold.'],
      ['Return and costs', 'Divide gross P&L by the original cost to get gross return. Brokerage, taxes, and other charges can reduce net returns.'],
    ],
    Example: ProfitExample,
  },
  {
    label: 'Explore', icon: ListChecks, title: 'Choose where to start',
    intro: 'Build a watchlist, review a forecast, or connect Upstox to see your holdings.',
    points: [['Come back any time', 'Use App guide in the top bar to replay the tour and try the examples again.']],
    Example: DestinationLinks,
  },
]

export default function WelcomeGuide({ onClose }) {
  const [step, setStep] = useState(0)
  const dialogRef = useRef(null)
  const stepsRef = useRef(null)
  const contentRef = useRef(null)
  const returnFocusRef = useRef(null)
  const titleId = useId()
  const lesson = lessons[step]
  const { Example } = lesson
  const isLast = step === lessons.length - 1

  useEffect(() => {
    const dialog = dialogRef.current
    returnFocusRef.current = document.activeElement
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])

  useEffect(() => {
    const nav = stepsRef.current
    const activeTab = nav.querySelector('[aria-current="step"]')
    const bounds = nav.getBoundingClientRect()
    const activeBounds = activeTab.getBoundingClientRect()
    if (activeBounds.right > bounds.right) nav.scrollLeft += activeBounds.right - bounds.right + 12
    else if (activeBounds.left < bounds.left) nav.scrollLeft -= bounds.left - activeBounds.left + 12
  }, [step])

  function closeGuide() {
    dialogRef.current.close()
    if (returnFocusRef.current instanceof HTMLElement && returnFocusRef.current.isConnected) {
      returnFocusRef.current.focus({ preventScroll: true })
    }
    onClose()
  }

  function goTo(index) {
    setStep(index)
    if (contentRef.current) contentRef.current.scrollTop = 0
  }

  return (
    <dialog
      ref={dialogRef}
      className="welcome-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); closeGuide() }}
      onClick={(event) => { if (event.target === event.currentTarget) closeGuide() }}
    >
      <div className="welcome-shell">
        <header className="welcome-header">
          <div>
            <p className="text-xs font-bold text-cobalt">App guide</p>
            <h2 id={titleId} className="mt-1 text-xl font-black tracking-tight sm:text-2xl">Welcome to SmartNifty</h2>
          </div>
          <button type="button" aria-label="Close app guide" onClick={closeGuide} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-mist text-ink hover:bg-lavender">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <nav ref={stepsRef} className="welcome-steps" aria-label="Guide topics">
          {lessons.map(({ label, icon: Icon }, index) => (
            <button key={label} type="button" aria-current={index === step ? 'step' : undefined} onClick={() => goTo(index)}>
              <Icon size={15} className="shrink-0" aria-hidden="true" />{label}
            </button>
          ))}
        </nav>

        <div ref={contentRef} className="welcome-scroll">
          <div className="welcome-content" key={lesson.label}>
            <div className="welcome-lesson">
              <h3 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">{lesson.title}</h3>
              <p className="mt-3 text-sm leading-6 text-ink/75">{lesson.intro}</p>
            </div>
            <section className="welcome-example" aria-label={isLast ? 'Open a SmartNifty page' : 'Interactive example'}>
              {!isLast && <p className="mb-3 text-xs font-bold text-indigo-200">Illustrative example</p>}
              <Example onNavigate={closeGuide} />
            </section>
            <div className="welcome-points">
              <dl className="space-y-3.5">
                {lesson.points.map(([title, body]) => (
                  <div key={title}>
                    <dt className="text-xs font-black text-ink">{title}</dt>
                    <dd className="mt-0.5 text-xs leading-5 text-ink/75">{body}</dd>
                  </div>
                ))}
              </dl>
              {lesson.source && (
                <a href={lesson.source[1]} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-xs font-semibold text-cobalt hover:underline">
                  {lesson.source[0]}
                </a>
              )}
            </div>
          </div>
        </div>

        <footer className="welcome-footer">
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button type="button" onClick={() => goTo(step - 1)} className="welcome-secondary" aria-label="Previous topic">
                <ArrowLeft size={16} aria-hidden="true" /><span className="hidden sm:inline">Back</span>
              </button>
            )}
            <span className="text-xs font-semibold text-ink/65" aria-live="polite">{step + 1} of {lessons.length}<span className="sr-only">, {lesson.label}</span></span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            {!isLast && <button type="button" onClick={closeGuide} className="welcome-secondary">Skip tour</button>}
            <button
              type="button"
              onClick={isLast ? closeGuide : () => goTo(step + 1)}
              className="button-primary gap-1.5 whitespace-nowrap sm:px-5"
            >
              {isLast ? 'Done' : 'Next'}{!isLast && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  )
}
