import { Link } from 'react-router-dom'
import NewsArticleCard from './NewsArticleCard'
import NewsCoverageNotice from './NewsCoverageNotice'
import Icon from '../ui/Icon'

export default function InstrumentNewsSection({ title, description, articles, loading, error, collectionStatus, emptyMessage = 'No indexed news is available for these instruments yet.', showAll = true }) {
  return <section className="surface overflow-hidden">
    <div className="flex flex-col gap-3 border-b border-ink/[.07] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div><p className="eyebrow">Market news</p><h2 className="mt-2 text-xl font-black">{title}</h2><p className="mt-1 text-xs leading-5 text-ink/40">{description}</p></div>{showAll && <Link to="/news" className="text-[10px] font-black text-cobalt hover:underline">Open news centre</Link>}</div>
    <NewsCoverageNotice status={collectionStatus} />
    {loading && <div className="grid gap-3 p-5 md:grid-cols-2">{[0, 1, 2, 3].map((item) => <div key={item} className="h-44 animate-pulse rounded-2xl bg-mist/70" />)}</div>}
    {!loading && error && <div className="p-7 text-center"><p className="text-xs font-semibold text-coral">{error}</p></div>}
    {!loading && !error && !articles.length && <div className="grid min-h-48 place-items-center p-7 text-center"><div><span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-gold/25"><Icon name="news" /></span><p className="mt-3 text-sm font-black">No recent coverage</p><p className="mt-1 text-xs text-ink/40">{emptyMessage}</p></div></div>}
    {!loading && articles.length > 0 && <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-2">{articles.map((article) => <NewsArticleCard key={article.id} article={article} />)}</div>}
  </section>
}
