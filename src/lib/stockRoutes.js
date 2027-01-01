export function stockForecastPath(symbol) {
  return `/stocks/${encodeURIComponent(symbol)}?view=forecast`
}
