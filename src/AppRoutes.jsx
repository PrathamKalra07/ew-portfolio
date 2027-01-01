import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Dashboard from './components/Dashboard'
import { GuestRoute, ProtectedRoute } from './components/RouteGuards'

const OverviewPage = lazy(() => import('./components/dashboard/OverviewPage'))
const PortfolioPage = lazy(() => import('./components/dashboard/PortfolioPage'))
const NewsPage = lazy(() => import('./components/dashboard/NewsPage'))
const ResearchPage = lazy(() => import('./components/dashboard/ResearchPage'))
const WorkbenchPage = lazy(() => import('./components/dashboard/WorkbenchPage'))
const SettingsPage = lazy(() => import('./components/dashboard/SettingsPage'))
const StockDetailPage = lazy(() => import('./components/dashboard/StockDetailPage'))
const MarketTrendsPage = lazy(() => import('./components/dashboard/MarketTrendsPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))

function PageLoader() {
  return <div className="grid min-h-[50vh] place-items-center"><div className="text-center"><span className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-ink/10 border-t-cobalt" /><p className="mt-3 text-xs font-semibold text-ink/35">Loading SmartNifty…</p></div></div>
}

function LazyPage({ children }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>
}

function LegacyResearchRoute() {
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: '/recommendations', search, hash }} replace />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuestRoute />}><Route path="/login" element={<LazyPage><LoginPage /></LazyPage>} /></Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<Dashboard />}>
          <Route path="/overview" element={<LazyPage><OverviewPage /></LazyPage>} />
          <Route path="/portfolio" element={<LazyPage><PortfolioPage /></LazyPage>} />
          <Route path="/news" element={<LazyPage><NewsPage /></LazyPage>} />
          <Route path="/recommendations" element={<LazyPage><ResearchPage /></LazyPage>} />
          <Route path="/workbench" element={<LazyPage><WorkbenchPage /></LazyPage>} />
          <Route path="/research" element={<LegacyResearchRoute />} />
          <Route path="/settings" element={<LazyPage><SettingsPage /></LazyPage>} />
          <Route path="/stocks/:symbol" element={<LazyPage><StockDetailPage /></LazyPage>} />
          <Route path="/market-trends" element={<LazyPage><MarketTrendsPage /></LazyPage>} />
          <Route path="/admin" element={<Navigate to="/settings" replace />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  )
}
