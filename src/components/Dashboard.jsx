import { lazy, Suspense, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useMarketData } from '../contexts/MarketDataContext'
import OrderTicket from './dashboard/OrderTicket'
import DashboardSidebar from './layout/DashboardSidebar'
import DashboardTopbar from './layout/DashboardTopbar'
import MobileNavigation from './layout/MobileNavigation'

const WelcomeGuide = lazy(() => import('./welcome/WelcomeGuide'))

export default function Dashboard() {
  const { user, signOut } = useAuth()
  const market = useMarketData()
  const { pathname } = useLocation()
  const [order, setOrder] = useState(null)
  const [orderMessage, setOrderMessage] = useState('')
  const [guideRequested, setGuideRequested] = useState(false)
  const [guideDismissedFor, setGuideDismissedFor] = useState(null)
  const displayName = user?.signInDetails?.loginId || user?.username || 'Investor'
  const source = market.live ? 'fargate' : 'lambda'
  const guideKey = `smartnifty.welcome.v1:${user?.userId || user?.username || displayName}`
  const guideSeen = useMemo(() => {
    try { return window.localStorage.getItem(guideKey) === 'seen' }
    catch { return false }
  }, [guideKey])
  const showGuide = !order && (guideRequested || (pathname === '/overview' && !guideSeen && guideDismissedFor !== guideKey))

  function dismissGuide() {
    setGuideRequested(false)
    setGuideDismissedFor(guideKey)
    try { window.localStorage.setItem(guideKey, 'seen') }
    catch { /* The dismissal still applies to this session. */ }
  }

  function placedOrder(result) {
    setOrder(null)
    setOrderMessage(
      result.mode === 'modify'
        ? `Modified order for ${result.quantity} ${result.symbol} submitted to Upstox.`
        : `${result.side} order for ${result.quantity} ${result.symbol} submitted to Upstox.`,
    )
    window.setTimeout(() => setOrderMessage(''), 4000)
  }
  
  return (
    <main className="min-h-screen bg-transparent text-ink lg:pl-72">
      <DashboardSidebar displayName={displayName} onSignOut={signOut} />
      <DashboardTopbar displayName={displayName} source={source} marketOpen={market.marketOpen} onSignOut={signOut} onOpenGuide={() => setGuideRequested(true)} />
      {orderMessage && <div className="fixed right-5 top-20 z-50 rounded-2xl bg-ink px-5 py-3 text-xs font-semibold text-white shadow-card">{orderMessage}</div>}
      <div className="mx-auto max-w-[1540px] px-4 pb-28 pt-6 sm:px-7 lg:px-10 lg:pb-14 lg:pt-9">
        {market.notice && <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"><span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" /><div><p className="text-xs font-black">Market data notice</p><p className="mt-1 text-xs leading-5 text-amber-800">{market.notice.message}</p></div></div>}
        {market.error && market.status === 'error' && <div className="mb-5 flex items-start gap-3 rounded-2xl border border-coral/20 bg-coral/5 px-4 py-3 text-coral"><span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-coral" /><div><p className="text-xs font-black">Market data error</p><p className="mt-1 text-xs leading-5">{market.error.message || 'The live stream and fallback data source are unavailable.'}</p></div></div>}
        <Outlet context={{ onOrder: setOrder }} />
      </div>
      <MobileNavigation />
      <OrderTicket order={order} onClose={() => setOrder(null)} onPlaced={placedOrder} />
      {showGuide && <Suspense fallback={null}><WelcomeGuide onClose={dismissGuide} /></Suspense>}
    </main>
  )
}
