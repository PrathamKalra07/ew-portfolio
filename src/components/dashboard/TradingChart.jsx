import { useEffect, useMemo, useRef, useState } from 'react'
import { CandlestickSeries, ColorType, CrosshairMode, HistogramSeries, LineSeries, LineStyle, createChart } from 'lightweight-charts'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })

const istDateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const istDateTimeFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' })
const istTimeFmt = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' })

function chartTime(value, intraday) {
  const date = value instanceof Date ? value : new Date(value)
  return intraday ? Math.floor(date.getTime() / 1000) : date.toISOString().slice(0, 10)
}

function displayChartDate(value) {
  if (value && typeof value === 'object' && 'year' in value) {
    return istDateFmt.format(new Date(Date.UTC(value.year, value.month - 1, value.day)))
  }
  if (typeof value === 'number') {
    return istDateTimeFmt.format(new Date(value * 1000))
  }
  return istDateFmt.format(new Date(`${value}T00:00:00+05:30`))
}

function movingAverage(rows, period) {
  if (rows.length < period) return []
  let sum = 0
  return rows.flatMap((row, index) => {
    sum += row.close
    if (index >= period) sum -= rows[index - period].close
    return index >= period - 1 ? [{ time: row.time, value: sum / period }] : []
  })
}

export default function TradingChart({ candles, intraday = false, currentPrice, priceUpdatedAt, live = false }) {
  const containerRef = useRef(null)
  const chartRef = useRef(null)
  const candleSeriesRef = useRef(null)
  const lineSeriesRef = useRef(null)
  const smaSeriesRef = useRef(null)
  const currentPriceLinesRef = useRef([])
  const [chartType, setChartType] = useState('candles')
  const [showSma, setShowSma] = useState(true)
  const [crosshair, setCrosshair] = useState(null)
  const [dragging, setDragging] = useState(false)

  const rows = useMemo(() => candles
    .map((candle) => ({
      time: chartTime(candle.time, intraday),
      open: Number(candle.open),
      high: Number(candle.high),
      low: Number(candle.low),
      close: Number(candle.close),
      volume: Number(candle.volume) || 0,
    }))
    .filter((row) => [row.open, row.high, row.low, row.close].every(Number.isFinite))
    .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0))
    .filter((row, index, all) => index === all.length - 1 || row.time !== all[index + 1].time), [candles, intraday])

  useEffect(() => {
    if (!containerRef.current || !rows.length) return undefined

    const chart = createChart(containerRef.current, {
      autoSize: true,
      height: 470,
      layout: {
        background: { type: ColorType.Solid, color: '#ffffff' },
        textColor: 'rgba(5,46,38,.56)',
        attributionLogo: true,
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
      },
      grid: {
        vertLines: { color: 'rgba(5,46,38,.055)' },
        horzLines: { color: 'rgba(5,46,38,.055)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(79,70,229,.55)', labelBackgroundColor: '#4f46e5' },
        horzLine: { color: 'rgba(79,70,229,.38)', labelBackgroundColor: '#4f46e5' },
      },
      rightPriceScale: { borderColor: 'rgba(5,46,38,.1)', scaleMargins: { top: 0.08, bottom: 0.28 } },
      timeScale: {
        borderColor: 'rgba(5,46,38,.1)',
        rightOffset: 3,
        barSpacing: intraday ? 28 : 9,
        minBarSpacing: 3,
        timeVisible: intraday,
        secondsVisible: false,
        fixLeftEdge: true,
        ...(intraday ? {
          tickMarkFormatter: (time) => istTimeFmt.format(new Date(time * 1000)),
        } : {}),
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      localization: {
        locale: 'en-IN',
        priceFormatter: (value) => money.format(value),
        ...(intraday ? {
          timeFormatter: (time) => istDateTimeFmt.format(new Date(time * 1000)),
        } : {}),
      },
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#059669', downColor: '#e11d48', wickUpColor: '#059669', wickDownColor: '#e11d48',
      borderVisible: false, priceLineVisible: false, lastValueVisible: false, visible: chartType === 'candles',
    })
    candleSeries.setData(rows)

    const lineSeries = chart.addSeries(LineSeries, {
      color: '#4f46e5', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, visible: chartType === 'line',
    })
    lineSeries.setData(rows.map((row) => ({ time: row.time, value: row.close })))

    // Keep the LTP marker on one always-present invisible anchor series so
    // candle/line switching never creates duplicate price-axis indicators.
    const ltpAnchorSeries = chart.addSeries(LineSeries, {
      color: 'rgba(0,0,0,0)', lineVisible: false, crosshairMarkerVisible: false,
      priceLineVisible: false, lastValueVisible: false,
    })
    ltpAnchorSeries.setData(rows.map((row) => ({ time: row.time, value: row.close })))

    const initialCurrentPrice = Number.isFinite(Number(currentPrice)) ? Number(currentPrice) : rows.at(-1).close
    const currentPriceOptions = {
      price: initialCurrentPrice,
      color: '#4f46e5',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: Number.isFinite(Number(currentPrice)),
      lineVisible: Number.isFinite(Number(currentPrice)),
      title: 'LTP',
    }
    const currentPriceLine = ltpAnchorSeries.createPriceLine(currentPriceOptions)

    const smaSeries = chart.addSeries(LineSeries, {
      color: '#f59e0b', lineWidth: 2, priceLineVisible: false, lastValueVisible: false, visible: showSma,
      title: 'SMA 20',
    })
    smaSeries.setData(movingAverage(rows, 20))

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false,
    })
    volumeSeries.setData(rows.map((row) => ({
      time: row.time,
      value: row.volume,
      color: row.close >= row.open ? 'rgba(5,150,105,.3)' : 'rgba(225,29,72,.3)',
    })))
    volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.point || param.point.x < 0 || param.point.y < 0) {
        setCrosshair(null)
        return
      }
      const candle = param.seriesData.get(candleSeries)
      if (candle?.open == null) { setCrosshair(null); return }
      const volumePoint = param.seriesData.get(volumeSeries)
      setCrosshair({ ...candle, volume: volumePoint?.value || 0 })
    })

    chart.timeScale().fitContent()
    chartRef.current = chart
    candleSeriesRef.current = candleSeries
    lineSeriesRef.current = lineSeries
    smaSeriesRef.current = smaSeries
    currentPriceLinesRef.current = [currentPriceLine]
    return () => {
      chartRef.current = null
      candleSeriesRef.current = null
      lineSeriesRef.current = null
      smaSeriesRef.current = null
      currentPriceLinesRef.current = []
      chart.remove()
    }
  }, [rows, intraday])

  useEffect(() => {
    candleSeriesRef.current?.applyOptions({ visible: chartType === 'candles' })
    lineSeriesRef.current?.applyOptions({ visible: chartType === 'line' })
  }, [chartType])

  useEffect(() => { smaSeriesRef.current?.applyOptions({ visible: showSma }) }, [showSma])

  useEffect(() => {
    const numericPrice = Number(currentPrice)
    const available = Number.isFinite(numericPrice) && numericPrice > 0
    for (const priceLine of currentPriceLinesRef.current) {
      priceLine.applyOptions({
        price: available ? numericPrice : rows.at(-1)?.close || 0,
        color: '#4f46e5',
        title: 'LTP',
        lineVisible: available,
        axisLabelVisible: available,
      })
    }
  }, [currentPrice, rows])

  const active = crosshair || rows.at(-1)
  const activeUp = active.close >= active.open
  const activeMove = active.open ? ((active.close - active.open) / active.open) * 100 : 0
  const activeRange = active.high - active.low
  const activeDate = displayChartDate(active.time)
  const validCurrentPrice = Number.isFinite(Number(currentPrice)) && Number(currentPrice) > 0
  const currentPriceTime = priceUpdatedAt && !Number.isNaN(new Date(priceUpdatedAt).getTime())
    ? new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(priceUpdatedAt))
    : null

  return (
    <div className="overflow-hidden rounded-2xl border border-ink/[.07] bg-white">
      <div className="flex flex-col gap-3 border-b border-ink/[.07] bg-gradient-to-r from-lavender/25 via-white to-sky/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold tabular-nums">
          <span className="rounded-lg border border-violet-200/60 bg-violet-50/80 px-2.5 py-1.5 text-violet-600/70">{intraday ? 'TIME' : 'DATE'} <b className="ml-1 text-violet-700">{activeDate}</b></span>
          <span className="rounded-lg border border-ink/[.06] bg-white/80 px-2.5 py-1.5 text-ink/40">O <b className="ml-1 text-ink">{money.format(active.open)}</b></span>
          <span className="rounded-lg border border-emerald-200/60 bg-emerald-50/80 px-2.5 py-1.5 text-emerald-600/70">H <b className="ml-1 text-emerald-700">{money.format(active.high)}</b></span>
          <span className="rounded-lg border border-rose-200/60 bg-rose-50/80 px-2.5 py-1.5 text-coral/70">L <b className="ml-1 text-coral">{money.format(active.low)}</b></span>
          <span className={`rounded-lg border px-2.5 py-1.5 ${activeUp ? 'border-emerald-200/60 bg-emerald-50/80 text-emerald-600/70' : 'border-rose-200/60 bg-rose-50/80 text-coral/70'}`}>C <b className={`ml-1 ${activeUp ? 'text-emerald-700' : 'text-coral'}`}>{money.format(active.close)}</b></span>
          <span className={`rounded-lg border px-2.5 py-1.5 ${activeMove > 0 ? 'border-emerald-200/60 bg-emerald-50/80 text-emerald-600/70' : activeMove < 0 ? 'border-rose-200/60 bg-rose-50/80 text-coral/70' : 'border-ink/10 bg-mist/60 text-ink/45'}`}>MOVE <b className={`ml-1 ${activeMove > 0 ? 'text-emerald-700' : activeMove < 0 ? 'text-coral' : 'text-ink/55'}`}>{activeMove > 0 ? '▲ +' : activeMove < 0 ? '▼ ' : '— '}{activeMove.toFixed(2)}%</b></span>
          <span className="rounded-lg border border-amber-200/70 bg-amber-50/80 px-2.5 py-1.5 text-amber-700/70">RANGE <b className="ml-1 text-amber-800">{money.format(activeRange)}</b></span>
          <span className="rounded-lg border border-sky-200/70 bg-sky/50 px-2.5 py-1.5 text-cobalt/60">VOL <b className="ml-1 text-cobalt">{compact.format(active.volume)}</b></span>
          {validCurrentPrice && <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-indigo-600">LTP <b className="ml-1">{money.format(Number(currentPrice))}</b>{currentPriceTime && <small className="ml-1 opacity-60">· {currentPriceTime}</small>}</span>}
          {live && <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-emerald-700"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />LIVE</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-mist p-1">
            {['candles', 'line'].map((type) => <button key={type} type="button" onClick={() => setChartType(type)} className={`rounded-md px-3 py-1.5 text-[9px] font-black capitalize ${chartType === type ? 'bg-white text-cobalt shadow-sm' : 'text-ink/40'}`}>{type}</button>)}
          </div>
          <button type="button" onClick={() => setShowSma((value) => !value)} className={`rounded-lg border px-3 py-2 text-[9px] font-black ${showSma ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-ink/10 text-ink/40'}`}>SMA 20</button>
          <button type="button" onClick={() => chartRef.current?.timeScale().fitContent()} className="rounded-lg border border-ink/10 px-3 py-2 text-[9px] font-black text-ink/50">Reset view</button>
        </div>
      </div>
      <div className="relative" onPointerDown={() => setDragging(true)} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)} onPointerLeave={() => setDragging(false)}>
        <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-2 rounded-full border border-ink/10 bg-white/90 px-3 py-2 text-[9px] font-black text-ink/50 shadow-sm backdrop-blur">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="5" /><path d="M12 6v4M9.5 12.5h5" /></svg>
          <span>Scroll to zoom</span><span className="text-ink/20">·</span><span>Drag to pan</span>
        </div>
        <div ref={containerRef} className={`h-[470px] w-full [&_canvas]:!cursor-grab ${dragging ? '[&_canvas]:!cursor-grabbing' : ''}`} />
      </div>
      <div className="flex items-center justify-between border-t border-ink/[.06] px-4 py-2 text-[9px] font-semibold text-ink/35">
        <span>Scroll to zoom · drag to pan · hover for OHLC</span>
        <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer" className="hover:text-cobalt">Charts by TradingView</a>
      </div>
    </div>
  )
}
