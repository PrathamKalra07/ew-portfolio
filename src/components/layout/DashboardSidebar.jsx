import { NavLink } from 'react-router-dom'
import BrandMark from '../ui/BrandMark'
import Icon from '../ui/Icon'

const links = [
  { path: '/overview', label: 'Overview', icon: 'overview' },
  { path: '/portfolio', label: 'Portfolio', icon: 'portfolio' },
  { path: '/news', label: 'News', icon: 'news' },
  { path: '/recommendations', label: 'Forecasts', icon: 'forecast' },
  { path: '/workbench', label: 'Workbench', icon: 'workbench' },
  { path: '/settings', label: 'Settings', icon: 'settings' },
]

export default function DashboardSidebar({ displayName, onSignOut }) {
  const initial = displayName?.charAt(0)?.toUpperCase() || 'I'
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-cobalt/10 bg-gradient-to-b from-[#f8f9ff] via-[#fdfdff] to-[#f3f7fb] text-ink lg:flex">
      <div className="border-b border-cobalt/[.08] px-7 py-6"><BrandMark /></div>

      <div className="px-5 pt-6">
        <div className="flex items-center justify-between rounded-lg border border-emerald-600/10 bg-mint/70 px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="text-[11px] font-semibold text-ink/65">All systems operational</span>
          </div>
          <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">Live</span>
        </div>
      </div>

      <nav className="mt-7 px-4" aria-label="Primary navigation">
        <p className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[.2em] text-ink/30">Workspace</p>
        <div className="space-y-1">
          {links.map((item) => (
            <NavLink key={item.path} to={item.path} className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${isActive ? 'bg-lavender text-cobalt shadow-[inset_0_0_0_1px_rgba(79,70,229,.06)]' : 'text-ink/45 hover:bg-sky/70 hover:text-ink'}`}>
              {({ isActive }) => (
                <>
                  <span className={`grid h-8 w-8 place-items-center rounded-lg transition-colors ${isActive ? 'bg-white text-cobalt shadow-sm' : 'bg-ink/[.035] group-hover:bg-white'}`}><Icon name={item.icon} className="h-[17px] w-[17px]" /></span>
                  <span>{item.label}</span>
                  {isActive ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cobalt" /> : <Icon name="chevron" className="ml-auto h-3.5 w-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-35" />}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="mx-7 mt-8 border-t border-ink/[.07] pt-5">
        <p className="text-[10px] font-semibold leading-4 text-ink/35">Live market intelligence<br />for Indian equities.</p>
      </div>

      <div className="mt-auto border-t border-cobalt/[.08] p-4">
        <div className="rounded-xl border border-cobalt/[.08] bg-lavender/35 p-2">
          <div className="flex items-center gap-3 px-1 py-1">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-ink text-xs font-bold text-white shadow-sm">{initial}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-ink/80">{displayName}</p><p className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-ink/35">Investor account</p></div>
          </div>
          <button type="button" onClick={onSignOut} className="mt-2 w-full rounded-lg border border-ink/[.08] bg-white py-2 text-[10px] font-semibold text-ink/45 shadow-sm hover:border-cobalt/20 hover:text-cobalt">Sign out</button>
        </div>
      </div>
    </aside>
  )
}
