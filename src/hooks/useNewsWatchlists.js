import { useEffect, useState } from 'react'
import { listWatchlists } from '../lib/watchlistApi'

export function useNewsWatchlists() {
  const [watchlists, setWatchlists] = useState([])
  const [watchlistId, setWatchlistId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    listWatchlists().then((rows) => {
      if (!active) return
      setWatchlists(rows)
      setWatchlistId(String(rows.find((item) => item.isDefault)?.id ?? rows[0]?.id ?? ''))
    }).catch((requestError) => { if (active) setError(requestError.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return { watchlists, watchlistId, setWatchlistId, loading, error }
}
