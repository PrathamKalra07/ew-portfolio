import { CircleHelp } from 'lucide-react'
import DataSourceIndicator from '../DataSourceIndicator'
import BrandMark from '../ui/BrandMark'

export default function DashboardTopbar({ displayName, source, marketOpen, onSignOut, onOpenGuide }) {
  return (
    <header className="sticky top-0 z-30 border-b border-cobalt/[.08] bg-[#f8f9fc]/90 px-4 py-3 backdrop-blur-xl sm:px-7 lg:px-10">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-2 sm:gap-4">
        <div className="min-w-0 w-36 sm:w-44 lg:hidden"><BrandMark /></div>
        <div className="hidden lg:flex lg:items-center lg:gap-3"><span className={`h-2 w-2 rounded-full ${marketOpen ? 'bg-emerald-500' : 'bg-amber-400'}`} /><p className="text-xs font-semibold text-ink/45">Indian equities · {marketOpen ? 'Market session' : 'After hours'}</p></div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <DataSourceIndicator source={source} />
          <span className="hidden max-w-48 truncate text-xs font-semibold text-ink/45 sm:block lg:hidden xl:block">{displayName}</span>
          <button type="button" onClick={onOpenGuide} aria-label="Open app guide" className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-cobalt/15 bg-white px-2 text-xs font-bold text-cobalt hover:bg-lavender sm:px-3">
            <CircleHelp size={15} aria-hidden="true" /><span className="hidden sm:inline">App guide</span>
          </button>
          <button type="button" onClick={onSignOut} className="rounded-xl border border-ink/10 bg-white px-3 py-2 text-[11px] font-semibold text-ink/55 hover:border-ink hover:text-ink lg:hidden">Sign out</button>
        </div>
      </div>
    </header>
  )
}
