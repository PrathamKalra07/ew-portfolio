export function stockForecastPath(symbol) {
  return `/recommendations?symbol=${encodeURIComponent(symbol)}`
}
