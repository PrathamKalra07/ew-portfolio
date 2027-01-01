import { getAmplifySession } from './amplify'
import { queuedJsonFetch } from './httpClient'

const CACHE_TTL_MS = 5 * 60 * 1000
const MAX_PREDICTION_SYMBOLS = 100
export const MIN_LIVE_ACCURACY_SAMPLE = 30

const baseUrl = String(import.meta.env.VITE_PREDICTIONS_API_URL || import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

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

function normalizeAttribution(raw) {
  if (raw?.method !== 'tree_shap' || !Array.isArray(raw.groups)) return null
  const baseVolPct = toFiniteNumber(raw.base_vol_pct)
  const forecastVolPct = toFiniteNumber(raw.forecast_vol_pct)
  if (baseVolPct === null || forecastVolPct === null) return null
  const normalizeImpact = (value) => ({
    label: value.label,
    impactPp: toFiniteNumber(value.impact_pp) ?? 0,
    sharePct: toFiniteNumber(value.share_pct) ?? 0,
  })
  return {
    baseVolPct,
    forecastVolPct,
    groups: raw.groups.map((group) => ({
      ...normalizeImpact(group),
      factors: (group.factors || []).map((factor) => ({
        key: factor.key,
        ...normalizeImpact(factor),
      })),
    })),
  }
}

function normalizeDirectionDrivers(raw) {
  const baseUpPct = toFiniteNumber(raw?.baseline_up_pct)
  if (baseUpPct == null || !Array.isArray(raw.effects)) return null
  return {
    baseUpPct,
    return3Pct: toFiniteNumber(raw.return_3_pct),
    return5Pct: toFiniteNumber(raw.return_5_pct),
    effects: raw.effects.flatMap((item) => {
      const effectPp = toFiniteNumber(item?.effect_pp)
      return effectPp == null || typeof item?.key !== 'string' ? [] : [{ key: item.key, effectPp }]
    }),
  }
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
  const direction = row.direction || {}
  const upPct = toFiniteNumber(direction.ends_higher_probability_pct)
  const flatOrLowerPct = toFiniteNumber(direction.flat_or_lower_probability_pct)

  return {
    symbol: String(row.symbol || '').toUpperCase(),
    instrumentKey: row.instrument_key || null,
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
    expectedMove5dPct: toFiniteNumber(row.turbulence?.typical_swing_pct) ?? horizonMoveFromVolPct(predictedVolPct, horizonDays),
    dailySwingPct: dailySwingFromVolPct(predictedVolPct),
    sessionsBehind: toFiniteNumber(row.sessions_behind) ?? 0,
    modelVersion: row.model_version || null,
    predictedAtUtc: row.predicted_at_utc || null,
    attribution: normalizeAttribution(row.attribution),
    aiBrief: row.ai_brief && typeof row.ai_brief === 'object' ? row.ai_brief : null,
    direction: {
      status: direction.status === 'available' && upPct !== null && flatOrLowerPct !== null
        ? 'available' : direction.status === 'unavailable' ? 'unavailable' : 'pending',
      upPct,
      flatOrLowerPct,
      experimental: direction.experimental === true,
      forecastSession: direction.forecast_session ?? null,
      targetDate: direction.target_date ?? null,
      outcomeStatus: direction.outcome_status ?? null,
      actualUp: typeof direction.actual_up === 'boolean' ? direction.actual_up : null,
      correct: typeof direction.correct === 'boolean' ? direction.correct : null,
      forecastKind: direction.forecast_kind ?? null,
      cutoffUtc: direction.cutoff_utc ?? null,
      newsObserved: direction.news_observed ?? null,
      newsEffectPp: toFiniteNumber(direction.news_effect_pp),
      shockAdjustmentPct: toFiniteNumber(direction.shock_adjustment_pp),
      shockCatalyst: direction.shock_catalyst && typeof direction.shock_catalyst === 'object' ? direction.shock_catalyst : null,
      newsEvidence: Array.isArray(direction.news_evidence) ? direction.news_evidence : null,
      drivers: normalizeDirectionDrivers(direction.drivers),
    },
    caveat: row.caveat || (universeTier === 2 ? 'Outside the trained reference set. Ranked against it, but the validated accuracy does not directly apply.' : ''),
    regime: volatilityRegime(predictedVolPct),
  }
}

async function cachedGet(path, { refresh = false } = {}) {
  if (!baseUrl) throw new Error('Set VITE_API_BASE_URL or VITE_PREDICTIONS_API_URL.')
  const session = await getAmplifySession()
  const token = session.tokens?.accessToken?.toString()
  if (!token) throw new Error('Sign in to load predictions.')

  const now = Date.now()
  const cached = responseCache.get(path)
  if (!refresh && cached && cached.expiresAt > now) {
    return cached.value
  }

  if (inFlightRequests.has(path)) {
    return inFlightRequests.get(path)
  }

  const promise = (async () => {
    const { ok, status, payload } = await queuedJsonFetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }, { cacheTtlMs: 0 })
    if (!ok) {
      const message = payload?.error || payload?.message || `Predictions request failed (${status}).`
      const error = new Error(payload?.hint ? `${message} (${payload.hint})` : message)
      error.status = status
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
  const rawSymbols = Array.isArray(symbols) ? symbols : typeof symbols === 'string' ? symbols.split(',') : []
  const requested = [...new Set(rawSymbols.map((symbol) => String(symbol || '').trim().toUpperCase()).filter(Boolean))]
  const resultLimit = Math.min(500, Math.max(1, Number(limit) || 500))
  const params = new URLSearchParams()
  if (tier === 1 || tier === 2 || tier === '1' || tier === '2') {
    params.set('tier', String(tier))
  }
  if (limit != null) {
    params.set('limit', String(resultLimit))
  }
  if (order === 'asc' || order === 'desc') {
    params.set('order', order)
  }

  function fetchBatch(batch) {
    const query = new URLSearchParams(params)
    if (batch.length) query.set('symbols', batch.join(','))
    return cachedGet(`/predictions${query.size ? `?${query}` : ''}`)
  }

  const batches = [requested.slice(0, MAX_PREDICTION_SYMBOLS)]
  for (let start = MAX_PREDICTION_SYMBOLS; start < requested.length; start += MAX_PREDICTION_SYMBOLS) {
    batches.push(requested.slice(start, start + MAX_PREDICTION_SYMBOLS))
  }
  const payloads = await Promise.all(batches.map(fetchBatch))
  const predictions = payloads.flatMap((payload) => (payload?.predictions || []).map(normalizePrediction).filter(Boolean))
  if (payloads.length > 1) {
    const sign = order === 'asc' ? 1 : -1
    predictions.sort((a, b) => sign * (a.predictedVol - b.predictedVol) || a.symbol.localeCompare(b.symbol))
    predictions.splice(resultLimit)
  }

  return {
    asOfDate: payloads.reduce((latest, payload) => payload?.as_of_date > (latest || '') ? payload.as_of_date : latest, null),
    count: predictions.length,
    predictions,
    notFound: payloads.flatMap((payload) => Array.isArray(payload?.not_found) ? payload.not_found : []),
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
    targetDate: row.target_date || null,
    predictedVol: toFiniteNumber(row.predicted_vol),
    predictedVolPct: toPct(row.predicted_vol, row.predicted_vol_pct),
    realisedVol: toFiniteNumber(row.realised_vol),
    realisedVolPct: toPct(row.realised_vol, row.realised_vol_pct),
    baselineVol: toFiniteNumber(row.baseline_vol),
    baselineVolPct: toPct(row.baseline_vol, row.baseline_vol_pct),
    absError: toFiniteNumber(row.abs_error),
    absErrorPct: toPct(row.abs_error, row.abs_error_pct),
    in80: typeof row.in_80 === 'boolean' ? row.in_80 : null,
    source: row.source || 'live',
  }))

  return {
    symbol: String(payload?.symbol || clean).toUpperCase(),
    latest,
    history,
    outcomes,
  }
}

function normalizeLiveAccuracy(row, minPredictions) {
  const predictions = toFiniteNumber(row.predictions) ?? 0
  return {
    modelVersion: row.model_version || null,
    source: row.source,
    predictions,
    minimumPredictions: minPredictions,
    isUsable: predictions >= minPredictions,
    published: toFiniteNumber(row.published),
    stocksScored: toFiniteNumber(row.stocks_scored),
    forecastDate: row.forecast_date || null,
    firstForecastDate: row.first_forecast_date || null,
    latestForecastDate: row.latest_forecast_date || null,
    latestTargetDate: row.latest_target_date || null,
    correlation: toFiniteNumber(row.correlation),
    baselineCorrelation: toFiniteNumber(row.baseline_correlation),
    mae: toFiniteNumber(row.mae),
    maePct: toPct(row.mae),
    baselineMaePct: toPct(row.baseline_mae),
    pairedModelMaePct: toPct(row.paired_model_mae),
    baselinePredictions: toFiniteNumber(row.baseline_predictions),
    coverage80: toFiniteNumber(row.coverage_80),
    coverage80Pct: toPct(row.coverage_80),
    inRange: toFiniteNumber(row.in_range),
    belowRange: toFiniteNumber(row.below_range),
    aboveRange: toFiniteNumber(row.above_range),
    meanRangeWidthPct: toPct(row.mean_range_width),
    meanOutsideGapPct: toPct(row.mean_outside_gap),
  }
}

export async function getAccuracy({ modelVersion, minPredictions = MIN_LIVE_ACCURACY_SAMPLE, refresh = false } = {}) {
  const payload = await cachedGet('/accuracy', { refresh })
  const summaryRows = Array.isArray(payload?.summary) ? payload.summary : []
  const tierRows = Array.isArray(payload?.by_tier) ? payload.by_tier : []
  const dateRows = Array.isArray(payload?.by_forecast_date) ? payload.by_forecast_date : []

  const liveSummaryRows = summaryRows.filter((row) => row?.source === 'live')
  const matchingSummaryRows = modelVersion
    ? liveSummaryRows.filter((row) => row?.model_version === modelVersion)
    : liveSummaryRows
  const primary = matchingSummaryRows[0] || liveSummaryRows[0] || null

  // by_tier currently has no model_version. Remove weak samples, and suppress
  // duplicated tiers rather than accidentally combining different models.
  const eligibleTierRows = tierRows.filter((row) => (
    row?.source === 'live' && (toFiniteNumber(row.predictions) ?? 0) >= minPredictions
    && (!row.model_version || row.model_version === primary?.model_version)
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
    liveSummary: primary ? normalizeLiveAccuracy(primary, minPredictions) : null,
    liveByModel: liveSummaryRows.map((row) => normalizeLiveAccuracy(row, minPredictions)),
    liveByForecastDate: dateRows.filter((row) => row?.source === 'live' && row.forecast_date)
      .map((row) => normalizeLiveAccuracy(row, minPredictions)),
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
