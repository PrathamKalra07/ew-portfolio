const DEFAULT_BASE_URL = 'https://exvrzpq605.execute-api.ap-southeast-2.amazonaws.com'
const CACHE_TTL_MS = 5 * 60 * 1000
export const MIN_LIVE_ACCURACY_SAMPLE = 30

const baseUrl = String(import.meta.env.VITE_PREDICTIONS_API_URL || DEFAULT_BASE_URL).replace(/\/$/, '')
const apiKey = String(import.meta.env.VITE_PREDICTIONS_API_KEY || '').trim()

const responseCache = new Map()
const inFlightRequests = new Map()

const QUANTILE_META = [
  ['0.05', '5%', 'Quiet week'],
  ['0.10', '10%', '80% band low'],
  ['0.25', '25%', ''],
  ['0.50', '50%', 'Median forecast'],
  ['0.75', '75%', ''],
  ['0.90', '90%', '80% band high'],
  ['0.95', '95%', 'Turbulent week'],
]

export function hasPredictionsApiKey() {
  return Boolean(apiKey)
}

export function clearPredictionsCache() {
  responseCache.clear()
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function toPct(fraction, explicitPct) {
  const pct = toFiniteNumber(explicitPct)
  if (pct !== null) return pct
  const frac = toFiniteNumber(fraction)
  return frac !== null ? frac * 100 : null
}

function toFraction(fraction, explicitPct) {
  const frac = toFiniteNumber(fraction)
  if (frac !== null) return frac
  const pct = toFiniteNumber(explicitPct)
  return pct !== null ? pct / 100 : null
}

export function dailySwingFromVolPct(volPct) {
  const value = toFiniteNumber(volPct)
  return value !== null ? value / Math.sqrt(252) : null
}

export function horizonMoveFromVolPct(volPct, horizonDays = 5) {
  const value = toFiniteNumber(volPct)
  const days = toFiniteNumber(horizonDays) || 5
  return value !== null ? value * Math.sqrt(days / 252) : null
}

function volatilityRegime(volPct) {
  if (volPct === null) return 'Unknown'
  if (volPct >= 65) return 'High'
  if (volPct >= 40) return 'Elevated'
  if (volPct >= 22) return 'Moderate'
  return 'Calm'
}

export function normalizeQuantiles(rawQuantiles, horizonDays = 5) {
  if (!rawQuantiles || typeof rawQuantiles !== 'object') return []
  return QUANTILE_META.map(([key, label, note]) => {
    const fraction = toFiniteNumber(rawQuantiles[key])
    if (fraction === null) return null
    const pct = fraction * 100
    return {
      key,
      label,
      note,
      fraction,
      pct,
      move5dPct: horizonMoveFromVolPct(pct, horizonDays),
    }
  }).filter(Boolean)
}

export function normalizePrediction(row) {
  if (!row || typeof row !== 'object') return null
  const horizonDays = toFiniteNumber(row.horizon_days) || 5
  const predictedVol = toFraction(row.predicted_vol, row.predicted_vol_pct)
  const predictedVolPct = toPct(row.predicted_vol, row.predicted_vol_pct)
  const currentVol = toFraction(row.current_vol, row.current_vol_pct)
  const currentVolPct = toPct(row.current_vol, row.current_vol_pct)
  const volChangePct = toFiniteNumber(row.vol_change_pct)
  const universeTier = toFiniteNumber(row.universe_tier)
  const quantileList = normalizeQuantiles(row.quantiles, horizonDays)
  const q10 = quantileList.find((item) => item.key === '0.10')
  const q90 = quantileList.find((item) => item.key === '0.90')
  const q50 = quantileList.find((item) => item.key === '0.50')

  return {
    symbol: String(row.symbol || '').toUpperCase(),
    asOfDate: row.as_of_date || null,
    panelDate: row.panel_date || row.as_of_date || null,
    universeTier,
    horizonDays,
    predictedVol,
    predictedVolPct,
    currentVol,
    currentVolPct,
    volChangePct,
    close: toFiniteNumber(row.close),
    quantiles: row.quantiles || null,
    quantileList,
    band80: q10 && q90 ? { lowFraction: q10.fraction, highFraction: q90.fraction, lowPct: q10.pct, highPct: q90.pct } : null,
    medianPct: q50 ? q50.pct : predictedVolPct,
    expectedMove5dPct: horizonMoveFromVolPct(predictedVolPct, horizonDays),
    dailySwingPct: dailySwingFromVolPct(predictedVolPct),
    sessionsBehind: toFiniteNumber(row.sessions_behind) ?? 0,
    modelVersion: row.model_version || null,
    predictedAtUtc: row.predicted_at_utc || null,
    caveat: row.caveat || (universeTier === 2 ? 'Outside the trained reference set. Ranked against it, but the validated accuracy does not directly apply.' : ''),
    regime: volatilityRegime(predictedVolPct),
  }
}

async function cachedGet(path) {
  if (!apiKey) {
    const error = new Error('VITE_PREDICTIONS_API_KEY is not configured in ui/.env.')
    error.code = 'MISSING_API_KEY'
    throw error
  }

  const now = Date.now()
  const cached = responseCache.get(path)
  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  if (inFlightRequests.has(path)) {
    return inFlightRequests.get(path)
  }

  const promise = (async () => {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-api-key': apiKey,
      },
    })
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      const message = payload?.error || payload?.message || `Predictions request failed (${response.status}).`
      const error = new Error(payload?.hint ? `${message} (${payload.hint})` : message)
      error.status = response.status
      error.hint = payload?.hint || ''
      throw error
    }
    responseCache.set(path, { value: payload, expiresAt: Date.now() + CACHE_TTL_MS })
    return payload
  })().finally(() => {
    inFlightRequests.delete(path)
  })

  inFlightRequests.set(path, promise)
  return promise
}

export async function getPredictions({ symbols, tier, limit = 500, order = 'desc' } = {}) {
  const params = new URLSearchParams()
  if (Array.isArray(symbols) && symbols.length) {
    const cleaned = [...new Set(symbols.map((s) => String(s || '').trim().toUpperCase()).filter(Boolean))].slice(0, 100)
    if (cleaned.length) params.set('symbols', cleaned.join(','))
  } else if (typeof symbols === 'string' && symbols.trim()) {
    params.set('symbols', symbols.trim().toUpperCase())
  }
  if (tier === 1 || tier === 2 || tier === '1' || tier === '2') {
    params.set('tier', String(tier))
  }
  if (limit != null) {
    params.set('limit', String(Math.min(500, Math.max(1, Number(limit) || 500))))
  }
  if (order === 'asc' || order === 'desc') {
    params.set('order', order)
  }

  const query = params.toString()
  const payload = await cachedGet(`/predictions${query ? `?${query}` : ''}`)
  return {
    asOfDate: payload?.as_of_date || null,
    count: toFiniteNumber(payload?.count) ?? (payload?.predictions?.length || 0),
    predictions: (payload?.predictions || []).map(normalizePrediction).filter(Boolean),
    notFound: Array.isArray(payload?.not_found) ? payload.not_found : [],
  }
}

export async function getStockPrediction(symbol) {
  const clean = String(symbol || '').trim().toUpperCase()
  if (!clean) throw new Error('A stock symbol is required.')
  const payload = await cachedGet(`/stock/${encodeURIComponent(clean)}`)
  const latest = normalizePrediction(payload?.latest)
  const history = Array.isArray(payload?.history) ? payload.history : []
  const outcomes = (Array.isArray(payload?.outcomes) ? payload.outcomes : []).map((row) => ({
    asOfDate: row.as_of_date,
    predictedVol: toFiniteNumber(row.predicted_vol),
    predictedVolPct: toPct(row.predicted_vol, row.predicted_vol_pct),
    realisedVol: toFiniteNumber(row.realised_vol),
    realisedVolPct: toPct(row.realised_vol, row.realised_vol_pct),
    baselineVol: toFiniteNumber(row.baseline_vol),
    baselineVolPct: toPct(row.baseline_vol, row.baseline_vol_pct),
    absError: toFiniteNumber(row.abs_error),
    absErrorPct: toPct(row.abs_error, row.abs_error_pct),
    in80: Boolean(row.in_80),
    source: row.source || 'live',
  }))

  return {
    symbol: String(payload?.symbol || clean).toUpperCase(),
    latest,
    history,
    outcomes,
  }
}

export async function getAccuracy({ modelVersion, minPredictions = MIN_LIVE_ACCURACY_SAMPLE } = {}) {
  const payload = await cachedGet('/accuracy')
  const summaryRows = Array.isArray(payload?.summary) ? payload.summary : []
  const tierRows = Array.isArray(payload?.by_tier) ? payload.by_tier : []

  // Show live outcomes only. Accuracy must also belong to the model version
  // that produced the prediction currently being displayed.
  const liveSummaryRows = summaryRows.filter((row) => row?.source === 'live')
  const matchingSummaryRows = modelVersion
    ? liveSummaryRows.filter((row) => row?.model_version === modelVersion)
    : liveSummaryRows
  const primary = matchingSummaryRows[0] || null
  const primaryPredictions = toFiniteNumber(primary?.predictions) ?? 0

  // by_tier currently has no model_version. Remove weak samples, and suppress
  // duplicated tiers rather than accidentally combining different models.
  const eligibleTierRows = tierRows.filter((row) => (
    row?.source === 'live' && (toFiniteNumber(row.predictions) ?? 0) >= minPredictions
  ))
  const tierCounts = eligibleTierRows.reduce((counts, row) => {
    const tier = String(row.universe_tier ?? row.tier ?? '')
    counts.set(tier, (counts.get(tier) || 0) + 1)
    return counts
  }, new Map())
  const unambiguousTierRows = eligibleTierRows.filter((row) => (
    tierCounts.get(String(row.universe_tier ?? row.tier ?? '')) === 1
  ))

  return {
    requestedModelVersion: modelVersion || null,
    availableModelVersions: [...new Set(liveSummaryRows.map((row) => row?.model_version).filter(Boolean))],
    liveSummary: primary
      ? {
          modelVersion: primary.model_version || null,
          source: primary.source,
          predictions: primaryPredictions,
          minimumPredictions: minPredictions,
          isUsable: primaryPredictions >= minPredictions,
          correlation: toFiniteNumber(primary.correlation),
          baselineCorrelation: toFiniteNumber(primary.baseline_correlation),
          mae: toFiniteNumber(primary.mae),
          maePct: toPct(primary.mae),
          coverage80: toFiniteNumber(primary.coverage_80),
          coverage80Pct: toPct(primary.coverage_80),
        }
      : null,
    liveByTier: unambiguousTierRows.map((row) => ({
      universeTier: toFiniteNumber(row.universe_tier ?? row.tier),
      predictions: toFiniteNumber(row.predictions) ?? 0,
      correlation: toFiniteNumber(row.correlation),
      baselineCorrelation: toFiniteNumber(row.baseline_correlation),
      maePct: toPct(row.mae),
      coverage80Pct: toPct(row.coverage_80),
    })),
    tierComparisonAvailable: unambiguousTierRows.length > 0,
    tierRowsSuppressed: tierRows.length - unambiguousTierRows.length,
    note: payload?.note || '',
  }
}

export async function getPredictionHealth() {
  const payload = await cachedGet('/health')
  return {
    latestPanelDate: payload?.latest_panel_date || null,
    symbols: toFiniteNumber(payload?.symbols) ?? 0,
    staleSymbols: toFiniteNumber(payload?.stale_symbols) ?? 0,
    worstSessionsBehind: toFiniteNumber(payload?.worst_sessions_behind) ?? 0,
    liveOutcomes: toFiniteNumber(payload?.live_outcomes) ?? 0,
    status: payload?.status || 'ok',
  }
}
