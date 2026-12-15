import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useMarketData } from '../../contexts/MarketDataContext'
import { useInstrumentNews } from '../../hooks/useInstrumentNews'
import { beginUpstoxConnect, cancelOrder, disconnectUpstox, getPortfolio, getUpstoxConnectionStatus } from '../../lib/portfolioApi'
import { addWatchlistItem, ensureDefaultWatchlist, getWatchlist, listWatchlists, normalizeWatchlistItems } from '../../lib/watchlistApi'
import DataSourceIndicator from '../DataSourceIndicator'
import InstrumentNewsSection from '../news/InstrumentNewsSection'
import PortfolioOrders from './PortfolioOrders'
import { reconcilePortfolio } from '../../lib/portfolioState'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
function num(o, ...keys) { for (const key of keys) if (Number.isFinite(Number(o?.[key]))) return Number(o[key]); return 0 }
function nonZero(o, ...keys) { for (const key of keys) { const value = Number(o?.[key]); if (Number.isFinite(value) && value !== 0) return value } return 0 }
function productLabel(value) { return ({ D: 'Delivery', I: 'Intraday', MTF: 'MTF', CO: 'Cover' })[String(value || '').toUpperCase()] || value || 'Position' }
function detailSymbol(value) { return String(value || '').trim().toUpperCase().replace(/-EQ$/, '') }
function stockPath(item) { const symbol = detailSymbol(item?.trading_symbol || item?.tradingsymbol || item?.symbol); const exchange = String(item?.exchange || 'NSE').toUpperCase(); return `/stocks/${encodeURIComponent(symbol)}?exchange=${exchange === 'BSE' ? 'BSE' : 'NSE'}` }
function movementClass(value) { return value > 0 ? 'text-emerald-600' : value < 0 ? 'text-coral' : 'text-ink/55' }
function movementArrow(value) { return value > 0 ? '▲' : value < 0 ? '▼' : '—' }
function Card({ label, amount, detail, tone, movement = false }) { return <article className={`rounded-2xl border border-ink/[.07] p-5 shadow-soft ${tone}`}><p className="eyebrow">{label}</p><p className={`mt-3 text-2xl font-black ${movement ? movementClass(amount) : ''}`}>{movement && <span className="mr-1" aria-hidden="true">{movementArrow(amount)}</span>}{money.format(amount)}</p><p className="mt-2 text-[10px] font-semibold text-ink/40">{detail}</p></article> }

export default function PortfolioPage() {
  const { onOrder } = useOutletContext()
  const market = useMarketData()
  const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [connection, setConnection] = useState(null)
  const [tracking, setTracking] = useState(false), [trackingMessage, setTrackingMessage] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const status = await getUpstoxConnectionStatus()
      setConnection(status)
      if (!status.connected) { setData(null); return }
      try { setData(await getPortfolio()) }
      catch (portfolioError) {
        if (portfolioError.code === 'BROKER_TOKEN_EXPIRED') {
          setConnection({ ...status, connected: false, status: 'expired' })
          setData(null)
        }
        setError(portfolioError.message)
      }
    } catch (statusError) {
      setConnection({ connected: null, status: 'unavailable' })
      setError(statusError.message)
    } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  const rawHoldings = Array.isArray(data?.holdings) ? data.holdings : [], positions = Array.isArray(data?.positions) ? data.positions : [], orders = Array.isArray(data?.orders) ? data.orders : []
  const { holdings, openPositions } = useMemo(() => reconcilePortfolio(rawHoldings, positions), [rawHoldings, positions])
  const portfolioInstrumentKeys = useMemo(() => [...new Set([...holdings, ...openPositions].map((item) => item.instrument_token || item.instrument_key).filter(Boolean))], [holdings, openPositions])
  const portfolioTrackedItems = useMemo(() => [...new Map([...holdings, ...openPositions].map((item) => {
    const instrumentKey = item.instrument_token || item.instrument_key
    const symbol = detailSymbol(item.trading_symbol || item.tradingsymbol)
    return [instrumentKey, { instrumentKey, tradingSymbol: symbol, stockName: item.company_name || item.name || symbol }]
  }).filter(([key]) => key)).values()], [holdings, openPositions])
  const portfolioNews = useInstrumentNews(portfolioInstrumentKeys, { perInstrument: 4, limit: 8 })
  useEffect(() => {
    if (!data) return undefined
    market.setInstrumentSource('portfolio', [...holdings, ...openPositions])
    return () => market.setInstrumentSource('portfolio', [])
  }, [data, holdings, openPositions, market.setInstrumentSource])
  const metrics = useMemo(() => {
    const result = holdings.reduce((r, x) => { const q = num(x, 'quantity') + num(x, 't1_quantity'), avg = num(x, 'average_price'), ltp = market.getPrice(detailSymbol(x.trading_symbol || x.tradingsymbol), num(x, 'last_price', 'close_price')); r.invested += Math.abs(q * avg); r.current += Math.abs(q * ltp); r.pnl += q * (ltp - avg); return r }, { invested: 0, current: 0, pnl: 0 })
    for (const x of openPositions) { const q = num(x, 'quantity'), avg = nonZero(x, 'average_price', 'buy_price', 'day_buy_price', 'sell_price', 'day_sell_price'), ltp = market.getPrice(detailSymbol(x.trading_symbol || x.tradingsymbol), num(x, 'last_price', 'close_price')), brokerCost = Math.abs(q > 0 ? nonZero(x, 'buy_value', 'day_buy_value') : nonZero(x, 'sell_value', 'day_sell_value')); result.invested += brokerCost || Math.abs(q * avg); result.current += Math.abs(q * ltp); result.pnl += q * (ltp - avg) }
    return result
  }, [holdings, openPositions, market.quotes])
  const available = num(data?.funds?.available_to_trade, 'total') || num(data?.funds?.available_to_trade?.cash_available_to_trade, 'total') || num(data?.funds, 'available_margin', 'available_cash') || num(data?.funds?.equity, 'available_margin', 'available_cash')
  async function trackPortfolioForForecasts() {
    setTracking(true); setTrackingMessage('')
    try {
      const watchlists = await listWatchlists()
      const loaded = await Promise.all(watchlists.map((row) => getWatchlist(row.id)))
      const existing = new Set(loaded.flatMap(normalizeWatchlistItems).map((item) => item.instrumentKey))
      const missing = portfolioTrackedItems.filter((item) => !existing.has(item.instrumentKey))
      if (!missing.length) { setTrackingMessage('Every portfolio instrument is already tracked for historical data.'); return }
      const watchlistId = await ensureDefaultWatchlist()
      const results = await Promise.allSettled(missing.map((item) => addWatchlistItem(item, watchlistId)))
      const added = results.filter((result) => result.status === 'fulfilled').length
      const failed = results.length - added
      setTrackingMessage(failed ? `${added} instruments queued for backfill; ${failed} could not be added.` : `${added} portfolio instruments queued for historical backfill and daily updates.`)
    } catch (requestError) { setTrackingMessage(requestError.message) }
    finally { setTracking(false) }
  }
  if (loading && connection === null) return <div className="grid min-h-[55vh] place-items-center"><p className="text-xs font-semibold text-ink/40">Checking your Upstox connection…</p></div>
  if (connection?.connected === false) return <section className="mx-auto grid min-h-[55vh] max-w-2xl place-items-center text-center"><div className="surface p-10"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#5f259f] text-xl font-black text-white">U</span><p className="eyebrow mt-6">Personal brokerage connection</p><h1 className="mt-3 text-3xl font-black">{connection.status === 'expired' ? 'Reconnect your Upstox account' : 'Access your Upstox portfolio'}</h1><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink/45">{connection.status === 'expired' ? 'Your Upstox session expired. Sign in again to continue.' : 'Sign in through Upstox to securely load your holdings, positions, available funds and order history.'}</p>{error && <p className="mt-4 text-xs text-coral">{error}</p>}<button type="button" onClick={beginUpstoxConnect} className="mt-7 inline-flex h-12 items-center justify-center gap-3 rounded-xl bg-[#5f259f] px-6 text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#4b1d80]"><span className="grid h-6 w-6 place-items-center rounded-lg bg-white/15 text-[10px]">U</span>{connection.status === 'expired' ? 'Reconnect Upstox' : 'Login with Upstox'}</button><p className="mt-4 text-[10px] font-semibold text-ink/35">Authentication happens on Upstox. SmartNifty never receives your Upstox password or PIN.</p></div></section>
  if (connection?.connected === null) return <section className="mx-auto grid min-h-[55vh] max-w-2xl place-items-center text-center"><div className="surface p-10"><p className="eyebrow">Connection check unavailable</p><h1 className="mt-3 text-3xl font-black">We couldn’t verify your Upstox login</h1><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink/45">Your brokerage connection has not been changed. This is a SmartNifty service error, not a request to log in again.</p><p className="mt-4 text-xs font-semibold text-coral">{error}</p><button onClick={load} className="mt-7 rounded-lg border border-ink/10 bg-white px-5 py-3 text-xs font-black">Try again</button></div></section>
  if (loading && connection?.connected && !data) return <div className="grid min-h-[55vh] place-items-center"><div className="text-center"><span className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-[#5f259f]/20 border-t-[#5f259f]" /><p className="mt-4 text-xs font-semibold text-ink/40">Loading your Upstox portfolio…</p></div></div>
  return <div className="portfolio-financials space-y-7">
    <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><div className="flex items-center gap-2"><p className="eyebrow">Live Upstox portfolio</p><DataSourceIndicator source="lambda" /></div><h1 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-5xl">Holdings and positions</h1><p className="mt-3 text-sm text-ink/45">Broker-reported quantities, prices, margins and orders.</p></div><div className="flex flex-wrap gap-2">{portfolioTrackedItems.length > 0 && <button onClick={trackPortfolioForForecasts} disabled={tracking} className="rounded-lg bg-cobalt px-4 py-2.5 text-[10px] font-black text-white disabled:opacity-50">{tracking ? 'Checking…' : 'Track for forecasts'}</button>}<button onClick={load} disabled={loading} className="rounded-lg border border-ink/10 bg-white px-4 py-2.5 text-[10px] font-black disabled:opacity-50">{loading ? 'Refreshing…' : 'Refresh'}</button>{connection?.connected && <button onClick={async () => { await disconnectUpstox(); setConnection({ connected: false, status: 'revoked' }); setData(null); setError('') }} className="rounded-lg px-4 py-2.5 text-[10px] font-black text-coral">Disconnect</button>}</div></section>
    {trackingMessage && <p className="rounded-xl border border-cobalt/15 bg-cobalt/5 p-4 text-xs font-semibold text-cobalt">{trackingMessage}</p>}
    {!loading && connection?.connected && !data && <section className="rounded-2xl border border-coral/15 bg-coral/5 p-8 text-center"><h2 className="text-lg font-black">Upstox is connected, but portfolio data could not be loaded</h2><p className="mt-2 text-xs font-semibold text-coral">{error || 'The portfolio service returned no data.'}</p><button onClick={load} className="mt-5 rounded-lg border border-ink/10 bg-white px-4 py-2.5 text-[10px] font-black">Try again</button></section>}
    {error && data && <p className="rounded-xl border border-coral/15 bg-coral/5 p-4 text-xs font-semibold text-coral">{error}</p>}
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Card label="Market value" amount={metrics.current} detail={`${holdings.length} holdings · ${openPositions.length} open positions`} tone="bg-lavender/55" /><Card label="Capital deployed" amount={metrics.invested} detail="What your open investments cost" tone="bg-mint/60" /><Card label="Unrealised P&L" amount={metrics.pnl} detail="Profit or loss if closed now" tone="bg-peach/60" movement /><Card label="Available funds" amount={available} detail="Cash available to trade" tone="bg-sky/70" /></section>
    <section className="surface overflow-hidden"><div className="flex justify-between border-b border-ink/[.07] px-6 py-5"><div><h2 className="text-lg font-black">Holdings</h2><p className="text-xs text-ink/40">Long-term delivery portfolio</p></div><span className="text-xs font-semibold">{holdings.length} assets</span></div><div className="overflow-x-auto"><table className="w-full min-w-[900px]"><thead className="bg-cream/70 text-[10px] uppercase text-ink/35"><tr><th className="px-6 py-4 text-left">Instrument</th><th>Qty</th><th>Average</th><th>LTP</th><th>Value</th><th>P&L</th><th>Action</th></tr></thead><tbody className="divide-y divide-ink/[.06]">{holdings.map(x => { const q=num(x,'quantity')+num(x,'t1_quantity'), avg=num(x,'average_price'), symbol=x.trading_symbol||x.tradingsymbol, cleanSymbol=detailSymbol(symbol), ltp=market.getPrice(cleanSymbol,num(x,'last_price','close_price')), pnl=q*(ltp-avg); return <tr key={x.instrument_token||symbol} className="text-center text-sm"><td className="px-6 py-4 text-left"><Link to={stockPath(x)} className="font-black hover:text-cobalt">{symbol}</Link><p className="text-[9px] text-ink/35">{x.company_name||x.instrument_token}</p></td><td>{q}</td><td>{money.format(avg)}</td><td><span className="font-bold">{money.format(ltp)}</span>{market.isLive(cleanSymbol)&&<span className="ml-2 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8px] font-black text-emerald-600">LIVE</span>}</td><td>{money.format(Math.abs(q*ltp))}</td><td className={`font-black ${pnl>=0?'text-emerald-600':'text-coral'}`}>{money.format(pnl)}</td><td><button onClick={()=>onOrder({symbol:cleanSymbol,instrumentToken:x.instrument_token,price:ltp,side:'BUY',onDone:load})} className="rounded-lg border border-cobalt/15 px-3 py-2 text-[10px] font-black text-cobalt">Trade</button></td></tr>})}</tbody></table>{!holdings.length&&<div className="p-8 text-center"><p className="text-xs font-semibold text-ink/40">No settled holdings yet.</p>{openPositions.length>0 && <p className="mt-2 text-[10px] text-ink/35">Today’s purchases are shown under Open positions and normally move to holdings on the next trading day.</p>}</div>}</div></section>
    <section className="surface overflow-hidden"><div className="flex items-center justify-between border-b border-ink/[.07] px-6 py-5"><div><h2 className="text-lg font-black">Open positions</h2><p className="text-xs text-ink/40">Positions that are still active today</p></div><span className="text-xs font-semibold">{openPositions.length} open</span></div>{openPositions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[940px]"><thead className="bg-cream/70 text-[10px] uppercase text-ink/35"><tr><th className="px-6 py-4 text-left">Instrument</th><th>Product</th><th>Qty</th><th>Average</th><th>LTP</th><th>Value</th><th>P&L</th><th>Action</th></tr></thead><tbody className="divide-y divide-ink/[.06]">{openPositions.map(x => { const q = num(x, 'quantity'), avg = nonZero(x, 'average_price', 'buy_price', 'day_buy_price', 'sell_price', 'day_sell_price'), symbol = x.trading_symbol || x.tradingsymbol, cleanSymbol = detailSymbol(symbol), ltp = market.getPrice(cleanSymbol, num(x, 'last_price', 'close_price')), pnl = q * (ltp - avg); return <tr key={`${x.instrument_token}-${x.product}`} className="text-center text-sm"><td className="px-6 py-4 text-left"><Link to={stockPath(x)} className="font-black hover:text-cobalt">{cleanSymbol}</Link><p className="mt-1 text-[9px] text-ink/35">View chart, history and quote</p></td><td><span className="rounded-full bg-ink/[.05] px-2.5 py-1 text-[10px] font-bold">{productLabel(x.product)}</span></td><td className="font-bold">{q}</td><td>{avg ? money.format(avg) : '—'}</td><td><span className="font-bold">{ltp ? money.format(ltp) : '—'}</span>{market.isLive(cleanSymbol)&&<span className="ml-2 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8px] font-black text-emerald-600">LIVE</span>}</td><td>{ltp ? money.format(Math.abs(q * ltp)) : '—'}</td><td className={`font-black ${pnl >= 0 ? 'text-emerald-600' : 'text-coral'}`}>{money.format(pnl)}</td><td><div className="flex items-center justify-center gap-3"><Link to={stockPath(x)} className="text-[10px] font-black text-ink/50 hover:text-cobalt">Details</Link><button onClick={() => onOrder({symbol: cleanSymbol, instrumentToken: x.instrument_token, price: ltp, side: q > 0 ? 'SELL' : 'BUY', product: x.product, onDone: load})} className="rounded-lg border border-cobalt/15 px-3 py-2 text-[10px] font-black text-cobalt">Exit / adjust</button></div></td></tr> })}</tbody></table></div> : <div className="p-8 text-center"><p className="text-xs font-semibold text-ink/40">No open positions.</p><p className="mt-2 text-[10px] text-ink/35">Active intraday and unsettled delivery trades will appear here.</p></div>}</section>
    <InstrumentNewsSection title="Portfolio news" description="Latest coverage across your settled holdings and open positions." articles={portfolioNews.articles} loading={portfolioNews.loading} error={portfolioNews.error} emptyMessage="No indexed articles currently match your portfolio instruments." />
    <PortfolioOrders orders={orders} onModify={(x) => onOrder({mode:'modify',orderId:x.order_id,symbol:detailSymbol(x.trading_symbol),instrumentToken:x.instrument_token,side:x.transaction_type,quantity:x.quantity,orderType:x.order_type,price:x.price||0,triggerPrice:x.trigger_price||0,validity:x.validity||'DAY',product:x.product||'D',onDone:load})} onCancel={async (x) => { if(window.confirm(`Cancel order ${x.order_id}?`)) { try { await cancelOrder(x.order_id); load() } catch(err) { setError(err.message) } } }} />
  </div>
}
