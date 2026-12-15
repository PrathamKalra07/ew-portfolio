import { useEffect, useMemo, useState } from 'react'
import { getStockNews } from '../lib/newsApi'

export function useInstrumentNews(instrumentKeys, { perInstrument = 4, limit = 8 } = {}) {
  const keySignature = useMemo(() => [...new Set((instrumentKeys || []).filter(Boolean))].sort().join(','), [instrumentKeys])
  const [state, setState] = useState({ articles: [], loading: false, error: '' })

  useEffect(() => {
    const keys = keySignature ? keySignature.split(',') : []
    if (!keys.length) { setState({ articles: [], loading: false, error: '' }); return undefined }
    let active = true
    setState((current) => ({ ...current, loading: true, error: '' }))
    Promise.allSettled(keys.map((key) => getStockNews(key, { limit: perInstrument })))
      .then((results) => {
        if (!active) return
        const articles = results.flatMap((result) => result.status === 'fulfilled' ? result.value.articles : [])
        const unique = [...new Map(articles.map((article) => [article.id, article])).values()]
          .sort((left, right) => new Date(right.publishedAt || 0) - new Date(left.publishedAt || 0))
          .slice(0, limit)
        const failed = results.filter((result) => result.status === 'rejected')
        setState({ articles: unique, loading: false, error: failed.length === results.length ? failed[0]?.reason?.message || 'Portfolio news could not be loaded.' : '' })
      })
    return () => { active = false }
  }, [keySignature, perInstrument, limit])

  return state
}
