import Icon from '../ui/Icon'

const scopes = [
  { id: 'feed', label: 'All watchlists' },
  { id: 'watchlist', label: 'By watchlist' },
  { id: 'stock', label: 'By stock' },
]

export default function NewsFilters({ scope, onScopeChange, selection, search, selectedStock, onSelectStock, onRefresh, refreshing }) {
  return (
    <section className="surface p-3 sm:p-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex overflow-x-auto rounded-2xl bg-mist p-1">
          {scopes.map((item) => <button key={item.id} type="button" onClick={() => onScopeChange(item.id)} className={`shrink-0 rounded-xl px-4 py-2.5 text-[10px] font-black transition ${scope === item.id ? 'bg-ink text-white shadow-sm' : 'text-ink/40 hover:text-ink'}`}>{item.label}</button>)}
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
          {scope === 'watchlist' && (
            <select value={selection.watchlistId} onChange={(event) => selection.setWatchlistId(event.target.value)} disabled={selection.loading || !selection.watchlists.length} className="field min-w-0 text-xs font-bold sm:w-52">
              {!selection.watchlists.length && <option value="">No watchlists</option>}
              {selection.watchlists.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          )}
          {scope === 'stock' && (
            <div className="relative min-w-0 sm:w-64">
              <input aria-label="Search stocks" placeholder={selectedStock ? `${selectedStock.symbol} · ${selectedStock.exchange}` : 'Search NSE or BSE stocks'} value={search.query} onChange={(event) => search.setQuery(event.target.value)} className="field w-full text-xs font-bold" />
              {search.query.trim().length >= 2 && (
                <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-ink/10 bg-white p-1 shadow-card">
                  {search.loading && <p className="p-2 text-xs text-ink/55" role="status">Searching…</p>}
                  {!search.loading && search.error && <p className="p-2 text-xs text-coral" role="status">{search.error}</p>}
                  {!search.loading && !search.error && !search.results.length && <p className="p-2 text-xs text-ink/55" role="status">No matching stocks</p>}
                  {!search.loading && !search.error && search.results.map((item) => (
                    <button key={item.instrumentKey} type="button" onClick={() => onSelectStock(item)} className="block w-full rounded-lg p-2 text-left text-xs hover:bg-mist focus-visible:bg-mist">
                      <span className="font-bold">{item.symbol} · {item.exchange}</span><span className="block truncate text-ink/55">{item.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <button type="button" onClick={onRefresh} disabled={refreshing} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-ink/10 px-4 text-[10px] font-black text-ink/55 transition hover:border-ink/25 hover:text-ink disabled:opacity-40"><Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />Refresh</button>
        </div>
      </div>
      {scope === 'watchlist' && selection.error && <p className="mt-3 rounded-xl bg-coral/5 px-3 py-2 text-xs font-semibold text-coral">{selection.error}</p>}
    </section>
  )
}
