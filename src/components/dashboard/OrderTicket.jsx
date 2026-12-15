import { useEffect, useState } from 'react'
import DataSourceIndicator from '../DataSourceIndicator'
import { useMarketData } from '../../contexts/MarketDataContext'
import { getPortfolio, modifyOrder, placeOrder } from '../../lib/portfolioApi'
import { reconcilePortfolio } from '../../lib/portfolioState'
import SellAuthorization from './SellAuthorization'

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

function normalizeProduct(value) {
  const upper = String(value || 'D').toUpperCase()
  if (upper === 'DELIVERY' || upper === 'D') return 'D'
  if (upper === 'INTRADAY' || upper === 'I') return 'I'
  if (upper === 'MTF') return 'MTF'
  return 'D'
}

export default function OrderTicket({ order, onClose, onPlaced }) {
  const market = useMarketData()
  const isModify = order?.mode === 'modify' && Boolean(order?.orderId)
  const [side, setSide] = useState(order?.side || 'BUY')
  const [quantity, setQuantity] = useState(1)
  const [orderType, setOrderType] = useState('MARKET')
  const [limitPrice, setLimitPrice] = useState(order?.price || 0)
  const [triggerPrice, setTriggerPrice] = useState(order?.triggerPrice || 0)
  const [product, setProduct] = useState('D')
  const [validity, setValidity] = useState('DAY')
  const [isAmo, setIsAmo] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  const [placing, setPlacing] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [needsAuthorization, setNeedsAuthorization] = useState(false)
  const [sellAvailable, setSellAvailable] = useState(null)
  const [portfolioError, setPortfolioError] = useState('')

  useEffect(() => {
    let active = true
    setSellAvailable(null)
    setPortfolioError('')
    if (!order || isModify) return () => { active = false }
    getPortfolio().then((data) => {
      if (!active) return
      const { holdings, openPositions } = reconcilePortfolio(data.holdings || [], data.positions || [])
      const owned = [...holdings, ...openPositions].some((item) =>
        (item.instrument_token || item.instrument_key) === order.instrumentToken && Number(item.quantity) > 0)
      setSellAvailable(owned)
      if (owned && order.side === 'SELL') setSide('SELL')
    }).catch(() => {
      if (!active) return
      setSellAvailable(false)
      setPortfolioError('Could not verify your holdings. Sell is unavailable; reopen the ticket to try again.')
    })
    return () => { active = false }
  }, [order, isModify])

  useEffect(() => {
    if (!order) return
    setSide(isModify ? order.side || 'BUY' : 'BUY')
    setQuantity(order.quantity || 1)
    setOrderType(order.orderType || 'MARKET')
    setLimitPrice(order.price || 0)
    setTriggerPrice(order.triggerPrice || 0)
    setProduct(normalizeProduct(order.product))
    setValidity(order.validity || 'DAY')
    setIsAmo(Boolean(order.isAmo))
    setIdempotencyKey(crypto.randomUUID())
    setConfirmed(false)
    setError('')
    setNeedsAuthorization(false)
  }, [order])

  if (!order) return null

  const needsPrice = orderType === 'LIMIT' || orderType === 'SL'
  const needsTrigger = orderType === 'SL' || orderType === 'SL-M'
  const estimatedPrice = needsPrice ? Number(limitPrice) : Number(order.price || 0)
  const estimatedValue = Math.max(0, Number(quantity)) * estimatedPrice

  async function submitOrder(event) {
    event.preventDefault()
    if (!confirmed) return
    if (!isModify && side === 'SELL' && sellAvailable !== true) return
    if (needsAuthorization) return
    if (!isModify && !order.instrumentToken) return
    setPlacing(true)
    setError('')
    try {
      let result
      if (isModify) {
        result = await modifyOrder({
          order_id: order.orderId,
          quantity: Number(quantity),
          validity,
          price: needsPrice ? Number(limitPrice) : 0,
          order_type: orderType,
          disclosed_quantity: 0,
          trigger_price: needsTrigger ? Number(triggerPrice) : 0,
        }, idempotencyKey)
      } else {
        result = await placeOrder({
          quantity: Number(quantity),
          product,
          validity,
          price: needsPrice ? Number(limitPrice) : 0,
          instrument_token: order.instrumentToken,
          order_type: orderType,
          transaction_type: side,
          disclosed_quantity: 0,
          trigger_price: needsTrigger ? Number(triggerPrice) : 0,
          is_amo: isAmo,
          slice: false,
          market_protection: -1,
          tag: `smartnifty-${Date.now()}`,
        }, idempotencyKey)
      }
      order.onDone?.()
      onPlaced?.({
        mode: isModify ? 'modify' : 'place',
        orderId: order.orderId || result?.data?.order_ids?.[0] || result?.data?.order_id,
        symbol: order.symbol,
        side,
        quantity: Number(quantity),
        orderType,
        product,
        orderIds: result?.data?.order_ids || (result?.data?.order_id ? [result.data.order_id] : []),
      })
    } catch (requestError) {
      setError(requestError.message)
      if (requestError.code === 'EDIS_AUTHORIZATION_REQUIRED') {
        setNeedsAuthorization(true)
        setConfirmed(false)
      }
    } finally {
      setPlacing(false)
    }
  }

  const invalidLimit = needsPrice && !(Number(limitPrice) > 0)
  const invalidTrigger = needsTrigger && !(Number(triggerPrice) > 0)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="presentation" onMouseDown={onClose}>
      <section className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-white p-6 shadow-2xl sm:rounded-[2rem]" role="dialog" aria-modal="true" aria-labelledby="order-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-coral">
              {isModify ? `Modify order · ${order.orderId}` : 'Live Upstox order'}
            </p>
            <h2 id="order-title" className="mt-2 text-2xl font-semibold">{order.symbol}</h2>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink/50">
              {order.price ? `LTP ${inr.format(order.price)}` : 'Live order'}
              <DataSourceIndicator source={market.isLive(order.symbol) ? 'fargate' : 'lambda'} />
            </p>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-ink/5 text-lg text-ink/60 hover:bg-ink/10" aria-label="Close order ticket">×</button>
        </div>

        <form className="mt-6 space-y-4" onSubmit={submitOrder}>
          <div className={`grid ${!isModify && sellAvailable === true ? 'grid-cols-2' : 'grid-cols-1'} gap-2 rounded-xl bg-ink/5 p-1`}>
            {(isModify ? [order.side || 'BUY'] : sellAvailable === true ? ['BUY', 'SELL'] : ['BUY']).map((option) => (
              <button key={option} type="button" disabled={isModify} onClick={() => setSide(option)} className={`rounded-lg py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-70 ${side === option ? option === 'BUY' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-rose-500 text-white shadow-sm' : 'text-ink/50'}`}>
                {option}
              </button>
            ))}
          </div>

          {portfolioError && <p role="status" className="text-[10px] text-ink/45">{portfolioError}</p>}

          <div className="grid grid-cols-3 gap-3">
            <label className="text-xs font-semibold">Quantity
              <input type="number" min="1" max="100000" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 px-3 text-sm outline-none focus:border-cobalt" />
            </label>
            <label className="text-xs font-semibold">Product
              <select value={product} disabled={isModify} onChange={(event) => setProduct(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-cobalt disabled:bg-ink/5 disabled:text-ink/40">
                <option value="D">Delivery</option>
                <option value="I">Intraday</option>
                <option value="MTF">MTF</option>
              </select>
            </label>
            <label className="text-xs font-semibold">Validity
              <select value={validity} onChange={(event) => setValidity(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-cobalt">
                <option value="DAY">DAY</option>
                <option value="IOC">IOC</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="text-xs font-semibold">Order type
              <select value={orderType} onChange={(event) => setOrderType(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-cobalt">
                <option value="MARKET">Market</option>
                <option value="LIMIT">Limit</option>
                <option value="SL">SL</option>
                <option value="SL-M">SL-M</option>
              </select>
            </label>
            <label className="text-xs font-semibold">Limit price
              <input type="number" step="0.05" min="0" value={limitPrice} disabled={!needsPrice} onChange={(event) => setLimitPrice(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 px-3 text-sm outline-none disabled:bg-ink/5 disabled:text-ink/35" />
            </label>
            <label className="text-xs font-semibold">Trigger price
              <input type="number" step="0.05" min="0" value={triggerPrice} disabled={!needsTrigger} onChange={(event) => setTriggerPrice(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-ink/15 px-3 text-sm outline-none disabled:bg-ink/5 disabled:text-ink/35" />
            </label>
          </div>

          {!isModify && (
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink/60">
              <input type="checkbox" checked={isAmo} onChange={(event) => setIsAmo(event.target.checked)} />
              After-market order (AMO)
            </label>
          )}

          {((side === 'SELL' && ['D', 'MTF'].includes(product)) || needsAuthorization) && <SellAuthorization required={needsAuthorization} onCompleted={() => {
            setIdempotencyKey(crypto.randomUUID())
            setNeedsAuthorization(false)
            setConfirmed(false)
            setError('')
          }} />}

          <div className="rounded-2xl border border-coral/15 bg-coral/5 p-4">
            <div className="flex justify-between text-sm"><span className="text-ink/50">Estimated value</span><span className="font-semibold">{inr.format(estimatedValue || 0)}</span></div>
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs font-semibold leading-5 text-coral"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1" />I understand this submits a real {isModify ? 'modification' : 'order'} to my connected Upstox account.</label>
          </div>

          {error && <p role="alert" className="rounded-xl bg-coral/5 p-3 text-xs font-semibold text-coral">{error}</p>}

          <button type="submit" disabled={placing || needsAuthorization || quantity < 1 || !confirmed || invalidLimit || invalidTrigger || (!isModify && !order.instrumentToken)} className={`h-12 w-full rounded-xl text-sm font-bold text-white transition disabled:opacity-40 ${side === 'BUY' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-rose-500 hover:bg-rose-600'}`}>
            {placing ? 'Submitting to Upstox...' : isModify ? `Modify ${order.symbol} order` : `${side === 'BUY' ? 'Buy' : 'Sell'} ${order.symbol} — live order`}
          </button>
        </form>
      </section>
    </div>
  )
}
