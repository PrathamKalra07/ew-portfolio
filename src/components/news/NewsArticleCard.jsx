import Icon from '../ui/Icon'

const dateTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
const istParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
})
const FORECAST_LOOKBACK_MS = 72 * 60 * 60 * 1000

/**
 * Returns the latest 6:00 AM IST forecast news cutoff as a UTC Date.
 * News published after this cutoff is shown live to the user but is NOT included
 * in today's morning prediction (it enters tomorrow's 6:00 AM IST run).
 */
function latestForecastCutoffUtc(now = new Date()) {
  const parts = Object.fromEntries(istParts.formatToParts(now).map((p) => [p.type, p.value]))
  const today6amIst = new Date(`${parts.year}-${parts.month}-${parts.day}T06:00:00+05:30`)
  if (Number(parts.hour) < 6) {
    return new Date(today6amIst.getTime() - 24 * 60 * 60 * 1000)
  }
  return today6amIst
}

function forecastInclusionStatus(publishedAt) {
  if (!publishedAt) return null
  const pubMs = new Date(publishedAt).getTime()
  if (Number.isNaN(pubMs)) return null
  const cutoffMs = latestForecastCutoffUtc().getTime()
  if (pubMs > cutoffMs) return 'after_cutoff'
  if (pubMs >= cutoffMs - FORECAST_LOOKBACK_MS) return 'included'
  return 'older'
}

function sentimentClasses(label, score) {
  if (label === 'positive' || (score ?? 0) > 0.05) return 'bg-emerald-500/10 text-emerald-700'
  if (label === 'negative' || (score ?? 0) < -0.05) return 'bg-coral/10 text-coral'
  return 'bg-ink/5 text-ink/45'
}

export default function NewsArticleCard({ article }) {
  const sentiment = article.sentimentLabel || (article.sentimentScore == null ? 'unscored' : article.sentimentScore > 0.05 ? 'positive' : article.sentimentScore < -0.05 ? 'negative' : 'neutral')
  const published = article.publishedAt && !Number.isNaN(new Date(article.publishedAt).getTime()) ? dateTime.format(new Date(article.publishedAt)) : 'Publication time unavailable'
  const inclusion = forecastInclusionStatus(article.publishedAt)
  const isAfterCutoff = inclusion === 'after_cutoff'

  return (
    <article
      className={`group rounded-2xl border bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-soft ${
        isAfterCutoff ? 'border-amber-400/50 bg-amber-50/20 hover:border-amber-400/80' : 'border-ink/[.07] hover:border-ink/15'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-[.12em] text-ink/35">
        <span>{article.source}</span>
        <span className="h-1 w-1 rounded-full bg-ink/15" />
        <time>{published}</time>
        <span className={`ml-auto rounded-full px-2.5 py-1 ${sentimentClasses(article.sentimentLabel, article.sentimentScore)}`}>{sentiment}</span>
      </div>
      {isAfterCutoff && (
        <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[10px] font-bold text-amber-800">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Live · After 6:00 AM cutoff (not in today&apos;s forecast)
        </div>
      )}
      {inclusion === 'included' && (
        <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-cobalt/[.08] px-2.5 py-1 text-[10px] font-bold text-cobalt/80">
          <span className="h-1.5 w-1.5 rounded-full bg-cobalt/70" />
          Included in today&apos;s forecast
        </div>
      )}
      <h3 className="mt-3 text-lg font-black leading-6 tracking-[-.02em] text-ink">{article.title}</h3>
      {article.summary && <p className="mt-2 line-clamp-3 text-xs leading-5 text-ink/45">{article.summary}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {article.instruments.slice(0, 4).map((item) => <span key={item} className="rounded-lg bg-mist px-2 py-1 text-[9px] font-black text-ink/45">{item}</span>)}
        {article.sentimentScore != null && <span className="text-[9px] font-bold text-ink/30">Score {article.sentimentScore.toFixed(3)}</span>}
        {article.url && <a href={article.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-black text-cobalt hover:underline">Read source <Icon name="external" className="h-3 w-3" /></a>}
      </div>
    </article>
  )
}
