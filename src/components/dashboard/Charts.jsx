import { useMemo, useState } from 'react'

export function LineChart({ values, height = 180, positive = true, label = 'Performance chart' }) {
  const width = 600
  const padding = 12
  const points = useMemo(() => {
    if (!values?.length) return ''
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = max - min || 1

    return values.map((value, index) => {
      const x = padding + (index / Math.max(values.length - 1, 1)) * (width - padding * 2)
      const y = padding + (1 - (value - min) / range) * (height - padding * 2)
      return `${x.toFixed(2)},${y.toFixed(2)}`
    }).join(' ')
  }, [height, values])

  const areaPoints = points ? `${padding},${height - padding} ${points} ${width - padding},${height - padding}` : ''
  const color = positive ? '#10b981' : '#f43f5e'

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full" role="img" aria-label={label} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`area-${positive ? 'up' : 'down'}`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((position) => (
        <line key={position} x1="0" x2={width} y1={height * position} y2={height * position} stroke="#052e26" strokeOpacity=".08" strokeDasharray="5 7" />
      ))}
      <polygon points={areaPoints} fill={`url(#area-${positive ? 'up' : 'down'})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function CandleChart({ candles }) {
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const width = 900
  const height = 390
  const chartLeft = 10
  const chartRight = 824
  const chartTop = 22
  const chartBottom = 292
  const volumeTop = 310
  const volumeBottom = 354
  const rawMin = Math.min(...candles.map((candle) => candle.low))
  const rawMax = Math.max(...candles.map((candle) => candle.high))
  const pricePadding = Math.max((rawMax - rawMin) * 0.06, rawMax * 0.002)
  const priceMin = rawMin - pricePadding
  const priceMax = rawMax + pricePadding
  const range = priceMax - priceMin || 1
  const plotWidth = chartRight - chartLeft
  const candleWidth = Math.max(2, Math.min(14, (plotWidth / candles.length) * 0.62))
  const xStep = plotWidth / candles.length
  const maxVolume = Math.max(1, ...candles.map((item) => Number(item.volume) || 0))
  const y = (price) => chartBottom - ((price - priceMin) / range) * (chartBottom - chartTop)
  const hovered = hoveredIndex == null ? null : candles[hoveredIndex]
  const hoveredX = hoveredIndex == null ? null : chartLeft + hoveredIndex * xStep + xStep / 2
  const tooltipWidth = 190
  const tooltipX = hoveredX == null ? 0 : Math.min(chartRight - tooltipWidth - 8, Math.max(8, hoveredX + (hoveredX > chartRight * 0.72 ? -tooltipWidth - 14 : 14)))
  const tooltipDate = hovered ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(hovered.time) : ''
  const volume = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
  const price = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const latest = candles.at(-1)
  const latestUp = latest.close >= latest.open
  const dateTicks = [...new Set([0, Math.round((candles.length - 1) * 0.25), Math.round((candles.length - 1) * 0.5), Math.round((candles.length - 1) * 0.75), candles.length - 1])]

  function selectAtPointer(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    const svgX = ((event.clientX - bounds.left) / bounds.width) * width
    const index = Math.floor((svgX - chartLeft) / xStep)
    setHoveredIndex(Math.max(0, Math.min(candles.length - 1, index)))
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full min-h-[340px] w-full touch-pan-y cursor-crosshair select-none" role="img" aria-label="Interactive historical candlestick and volume chart" onPointerMove={selectAtPointer} onPointerDown={selectAtPointer} onPointerLeave={() => setHoveredIndex(null)}>
      {[0, 0.25, 0.5, 0.75, 1].map((position) => {
        const yPosition = chartTop + position * (chartBottom - chartTop)
        const price = priceMax - position * range
        return (
          <g key={position}>
            <line x1={chartLeft} x2={chartRight} y1={yPosition} y2={yPosition} stroke="#052e26" strokeOpacity=".08" strokeDasharray="4 6" />
            <text x={chartRight + 10} y={yPosition + 4} fill="#052e26" fillOpacity=".5" fontSize="10">{price.toFixed(2)}</text>
          </g>
        )
      })}

      <line x1={chartLeft} x2={chartRight} y1={volumeTop - 8} y2={volumeTop - 8} stroke="#052e26" strokeOpacity=".08" />
      <text x={chartLeft} y={volumeTop + 2} fill="#052e26" fillOpacity=".35" fontSize="9" fontWeight="700">VOLUME</text>

      <line x1={chartLeft} x2={chartRight} y1={y(latest.close)} y2={y(latest.close)} stroke={latestUp ? '#059669' : '#e11d48'} strokeOpacity=".38" strokeDasharray="3 4" />
      <rect x={chartRight + 5} y={y(latest.close) - 9} width="67" height="18" rx="5" fill={latestUp ? '#059669' : '#e11d48'} />
      <text x={chartRight + 38.5} y={y(latest.close) + 3.5} fill="#fff" fontSize="9" fontWeight="700" textAnchor="middle">{price.format(latest.close)}</text>

      {candles.map((candle, index) => {
        const x = chartLeft + index * xStep + xStep / 2
        const openY = y(candle.open)
        const closeY = y(candle.close)
        const up = candle.close >= candle.open
        const color = up ? '#059669' : '#e11d48'
        const bodyTop = Math.min(openY, closeY)
        const bodyHeight = Math.max(1.5, Math.abs(closeY - openY))
        const volumeHeight = ((Number(candle.volume) || 0) / maxVolume) * (volumeBottom - volumeTop)

        return (
          <g key={candle.time.toISOString()}>
            <line x1={x} x2={x} y1={y(candle.high)} y2={y(candle.low)} stroke={color} strokeWidth="1.2" />
            <rect x={x - candleWidth / 2} y={bodyTop} width={candleWidth} height={bodyHeight} rx="1" fill={color} />
            <rect x={x - candleWidth / 2} y={volumeBottom - volumeHeight} width={candleWidth} height={volumeHeight} rx="1" fill={color} opacity=".22" />
          </g>
        )
      })}

      {dateTicks.map((index) => {
        const candle = candles[index]
        const x = chartLeft + index * xStep + xStep / 2
        const label = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }).format(candle.time)
        return <text key={index} x={x} y="379" fill="#052e26" fillOpacity=".42" fontSize="9" textAnchor={index === 0 ? 'start' : index === candles.length - 1 ? 'end' : 'middle'}>{label}</text>
      })}

      {hovered && (
        <g className="pointer-events-none">
          <line x1={hoveredX} x2={hoveredX} y1={chartTop} y2={volumeBottom} stroke="#4f46e5" strokeWidth="1" strokeOpacity=".55" strokeDasharray="4 4" />
          <line x1={chartLeft} x2={chartRight} y1={y(hovered.close)} y2={y(hovered.close)} stroke="#4f46e5" strokeWidth="1" strokeOpacity=".3" strokeDasharray="4 4" />
          <circle cx={hoveredX} cy={y(hovered.close)} r="4" fill="#fff" stroke="#4f46e5" strokeWidth="2" />
          <rect x={chartRight + 5} y={y(hovered.close) - 9} width="67" height="18" rx="5" fill="#4f46e5" />
          <text x={chartRight + 38.5} y={y(hovered.close) + 3.5} fill="#fff" fontSize="9" fontWeight="700" textAnchor="middle">{price.format(hovered.close)}</text>
          <g transform={`translate(${tooltipX}, 12)`}>
            <rect width={tooltipWidth} height="132" rx="10" fill="#18181b" fillOpacity=".96" />
            <text x="12" y="21" fill="#fff" fontSize="11" fontWeight="700">{tooltipDate}</text>
            <text x="12" y="43" fill="#a1a1aa" fontSize="10">Open</text><text x="178" y="43" fill="#fff" fontSize="10" fontWeight="700" textAnchor="end">₹{hovered.open.toFixed(2)}</text>
            <text x="12" y="61" fill="#a1a1aa" fontSize="10">High</text><text x="178" y="61" fill="#34d399" fontSize="10" fontWeight="700" textAnchor="end">₹{hovered.high.toFixed(2)}</text>
            <text x="12" y="79" fill="#a1a1aa" fontSize="10">Low</text><text x="178" y="79" fill="#fb7185" fontSize="10" fontWeight="700" textAnchor="end">₹{hovered.low.toFixed(2)}</text>
            <text x="12" y="97" fill="#a1a1aa" fontSize="10">Close</text><text x="178" y="97" fill="#fff" fontSize="10" fontWeight="700" textAnchor="end">₹{hovered.close.toFixed(2)}</text>
            <text x="12" y="116" fill="#a1a1aa" fontSize="10">Volume</text><text x="178" y="116" fill="#c7d2fe" fontSize="10" fontWeight="700" textAnchor="end">{volume.format(hovered.volume)}</text>
          </g>
        </g>
      )}
    </svg>
  )
}
