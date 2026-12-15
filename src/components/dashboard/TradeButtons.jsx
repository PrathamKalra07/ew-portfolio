import { useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { getMarketDetails } from '../../lib/upstoxRest'

export default function TradeButtons({ symbol, exchange = 'NSE' }) {
  const { onOrder } = useOutletContext() || {}
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  async function trade() {
    if (pending.current || !onOrder || !symbol) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const quote = await getMarketDetails(symbol, exchange)
      if (!quote?.instrumentKey || !(quote.price > 0)) throw new Error('A current quote and tradable instrument are required. Please try again.')
      onOrder({ symbol, instrumentToken: quote.instrumentKey, price: quote.price, side: 'BUY' })
    } catch (requestError) { setError(requestError.message) }
    finally { pending.current = false; setBusy(false) }
  }
  return <div>
    <div className="flex items-center gap-2" aria-label={`Trade ${symbol}`}>
      <button type="button" disabled={busy || !onOrder || !symbol} onClick={trade} className="rounded-lg bg-cobalt px-4 py-2 text-xs font-bold text-white disabled:opacity-40">Trade</button>
      {busy && <span role="status" className="text-[10px] text-ink/45">Getting quote…</span>}
    </div>
    {error && <p role="alert" className="mt-2 text-xs text-coral">{error}</p>}
  </div>
}
