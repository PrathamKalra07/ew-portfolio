const quantity = (value) => Number(value) || 0
const key = (item) => item.instrument_token || item.instrument_key

// Delivery sales appear as negative day positions before holdings settle.
// Offset only matching delivery holdings; retain any uncovered short quantity.
export function reconcilePortfolio(holdings, positions) {
  const offsets = new Map()
  for (const item of positions) {
    if (item.product === 'D' && key(item) && quantity(item.quantity) < 0) {
      offsets.set(key(item), (offsets.get(key(item)) || 0) - quantity(item.quantity))
    }
  }
  const consumed = new Map()
  const remainingHoldings = holdings.map((item) => {
    const total = quantity(item.quantity) + quantity(item.t1_quantity)
    const sold = Math.min(total, offsets.get(key(item)) || 0)
    offsets.set(key(item), (offsets.get(key(item)) || 0) - sold)
    consumed.set(key(item), (consumed.get(key(item)) || 0) + sold)
    return { ...item, quantity: total - sold, t1_quantity: 0 }
  }).filter((item) => item.quantity > 0)
  const adjustedPositions = positions.map((item) => {
    if (item.product !== 'D' || quantity(item.quantity) >= 0) return item
    const covered = Math.min(-quantity(item.quantity), consumed.get(key(item)) || 0)
    consumed.set(key(item), (consumed.get(key(item)) || 0) - covered)
    return { ...item, quantity: quantity(item.quantity) + covered }
  })
  return { holdings: remainingHoldings, openPositions: adjustedPositions.filter((item) => quantity(item.quantity) !== 0) }
}

export function isClosedOrder(order) {
  return ['complete', 'completed', 'cancelled', 'canceled', 'rejected'].includes(String(order.status || '').trim().toLowerCase())
}
