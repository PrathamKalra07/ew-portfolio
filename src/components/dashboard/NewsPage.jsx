import { useState } from 'react'
import { useNewsFeed } from '../../hooks/useNewsFeed'
import { useNewsSentiment } from '../../hooks/useNewsSentiment'
import { useNewsWatchlists } from '../../hooks/useNewsWatchlists'
import { useMarketSearch } from '../../hooks/useMarketSearch'
import { outsideNewsUniverseMessage } from '../../lib/newsApi'
import NewsArticleCard from '../news/NewsArticleCard'
import NewsCoverageNotice from '../news/NewsCoverageNotice'
import NewsFilters from '../news/NewsFilters'
import NewsSummary from '../news/NewsSummary'
import SentimentPanel from '../news/SentimentPanel'
import Icon from '../ui/Icon'

function groupBySector(articles) {
  const groups = new Map()
  for (const article of articles) {
    const category = article.sectors.length === 1 ? article.sectors[0] : {
      key: 'market-wide',
      label: 'Market and cross-sector news',
    }
    if (!groups.has(category.key)) groups.set(category.key, { ...category, articles: [] })
    groups.get(category.key).articles.push(article)
  }
  return [...groups.values()]
}

export default function NewsPage() {
  const [scope, setScope] = useState('feed')
  const [stockView, setStockView] = useState('company')
  const [days, setDays] = useState(30)
  const [selectedStock, setSelectedStock] = useState(null)
  const selection = useNewsWatchlists()
  const search = useMarketSearch()
  const instrumentKey = selectedStock?.instrumentKey || ''
  const view = scope === 'stock' ? stockView : 'company'
  const feed = useNewsFeed({ scope, watchlistId: selection.watchlistId, instrumentKey, limit: 20, view })
  const sentiment = useNewsSentiment(scope === 'stock' ? instrumentKey : '', days)
  let emptyMessage = 'No indexed articles are available for this selection yet.'
  if (scope === 'stock' && !selectedStock) emptyMessage = 'Search for a stock to view its news.'
  if (scope === 'stock' && feed.coverageStatus === 'outside_universe') emptyMessage = outsideNewsUniverseMessage
  if (view === 'sector' && selectedStock && !feed.sector && !feed.loading) emptyMessage = 'A sector has not been assigned to this stock yet.'
  const groups = scope === 'stock'
    ? [{ key: 'stock', articles: feed.articles }]
    : groupBySector(feed.articles)

  function selectStock(stock) {
    setSelectedStock(stock)
    setStockView('company')
    search.setQuery('')
  }

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">News intelligence</p><h1 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-5xl">Signals beyond price.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-ink/45">Follow coverage across every watchlist, isolate a portfolio theme, or inspect the sentiment history behind an individual stock.</p></div>
        <div className="rounded-2xl border border-ink/[.07] bg-white px-4 py-3 text-right shadow-sm"><p className="text-[9px] font-black uppercase tracking-[.15em] text-ink/30">Pipeline</p><p className="mt-1 flex items-center gap-2 text-xs font-black"><span className="h-2 w-2 rounded-full bg-emerald-400" />S3 indexed feed</p></div>
      </section>

      <NewsFilters scope={scope} onScopeChange={setScope} selection={selection} search={search} selectedStock={selectedStock} onSelectStock={selectStock} onRefresh={feed.reload} refreshing={feed.loading} />
      <NewsSummary articles={feed.articles} />

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/[.07] px-5 py-5 sm:px-6">
            <h2 className="text-xl font-black">{scope === 'feed' ? 'All watchlist news' : scope === 'watchlist' ? 'Watchlist news' : `${selectedStock?.symbol || 'Stock'} news`}</h2>
            {scope === 'stock' && selectedStock && (
              <div className="flex gap-1 rounded-xl bg-mist p-1" role="group" aria-label="News coverage type">
                {[['company', 'Company'], ['sector', feed.sector?.label || 'Sector']].map(([key, label]) => (
                  <button type="button" key={key} aria-pressed={view === key} onClick={() => setStockView(key)}
                    className={`rounded-lg px-3 py-2 text-xs font-bold ${view === key ? 'bg-white text-cobalt shadow-sm' : 'text-ink/60'}`}>{label}</button>
                ))}
              </div>
            )}
          </div>
          <NewsCoverageNotice status={feed.collectionStatus} />

          {feed.error && <div className="m-5 rounded-2xl border border-coral/10 bg-coral/5 p-4"><p className="text-xs font-black text-coral">News API request failed</p><p className="mt-1 text-xs leading-5 text-coral/80">{feed.error}</p><button type="button" onClick={feed.reload} className="mt-3 text-[10px] font-black text-coral underline">Try again</button></div>}
          {feed.loading && <div className="space-y-3 p-5 sm:p-6">{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-mist/70" />)}</div>}
          {!feed.loading && !feed.error && !feed.articles.length && <div className="grid min-h-80 place-items-center p-8 text-center"><div><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gold/25 text-ink"><Icon name="news" /></span><p className="mt-4 text-base font-black">No indexed articles yet</p><p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-ink/40">{emptyMessage}</p></div></div>}
          {!feed.loading && feed.articles.length > 0 && <div className="space-y-6 p-4 sm:p-5">{groups.map((group) => (
            <section key={group.key} className="space-y-3">
              {group.label && <h3 className="text-sm font-black">{group.label}</h3>}
              {group.articles.map((article) => <NewsArticleCard key={article.id} article={article} />)}
            </section>
          ))}</div>}
          {feed.cursor && <div className="border-t border-ink/[.07] p-4 text-center"><button type="button" onClick={feed.loadMore} disabled={feed.loadingMore} className="button-primary min-w-36 disabled:opacity-50">{feed.loadingMore ? 'Loading...' : 'Load more news'}</button></div>}
        </div>

        <SentimentPanel stock={scope === 'stock' ? selectedStock : null} days={days} onDaysChange={setDays} data={sentiment} />
      </section>
    </div>
  )
}
