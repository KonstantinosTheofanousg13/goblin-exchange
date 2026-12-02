/**
 * Price history as a clean gold line with a soft fill, and a hover card with the date, price
 * (in coins) and listed amount. Hourly and daily data both plot each period's closing market
 * price. TradingView Lightweight Charts; its logo is off because the footer credits it instead.
 */
import {
  AreaSeries,
  ColorType,
  createChart,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  LineStyle,
  type MouseEventParams,
  type UTCTimestamp,
} from 'lightweight-charts'
import { useEffect, useRef, useState } from 'react'
import type { Candle, CandleInterval } from '../lib/api'
import { copperToGold, formatAxisPrice, formatQuantity } from '../lib/money'
import { Money } from './Money'

const COLORS = {
  text: '#9a8f7c',
  grid: 'rgba(51, 41, 27, 0.6)',
  line: '#e8b84a',
  fillTop: 'rgba(232, 184, 74, 0.28)',
  fillBottom: 'rgba(232, 184, 74, 0.02)',
  crosshair: 'rgba(217, 168, 69, 0.5)',
}
const CARD_WIDTH = 190

interface Hover {
  x: number
  y: number
  candle: Candle
}

const toTime = (iso: string) => (Date.parse(iso) / 1000) as UTCTimestamp

export function PriceChart({ candles, interval }: { candles: Candle[]; interval: CandleInterval }) {
  const container = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)
  const priceSeries = useRef<ISeriesApi<'Area'> | null>(null)
  const byTime = useRef(new Map<number, Candle>())
  const [hover, setHover] = useState<Hover | null>(null)

  useEffect(() => {
    if (!container.current) return
    const c = createChart(container.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: COLORS.text,
        fontFamily: 'inherit',
        attributionLogo: false,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: COLORS.grid } },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: { color: COLORS.crosshair, style: LineStyle.Dashed, labelVisible: false },
        horzLine: { visible: false, labelVisible: false },
      },
      timeScale: { timeVisible: true, secondsVisible: false, borderVisible: false },
      rightPriceScale: { borderVisible: false },
    })
    priceSeries.current = c.addSeries(AreaSeries, {
      lineColor: COLORS.line,
      topColor: COLORS.fillTop,
      bottomColor: COLORS.fillBottom,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderColor: COLORS.line,
      crosshairMarkerBackgroundColor: '#16130f',
      priceFormat: { type: 'custom', formatter: formatAxisPrice, minMove: 0.0001 },
    })
    const onMove = (param: MouseEventParams) => {
      const candle = param.time === undefined ? undefined : byTime.current.get(param.time as number)
      if (!param.point || !candle || !container.current) {
        setHover(null)
        return
      }
      const width = container.current.clientWidth
      const x = param.point.x + 16 + CARD_WIDTH > width ? param.point.x - 16 - CARD_WIDTH : param.point.x + 16
      setHover({ x, y: Math.max(8, param.point.y - 40), candle })
    }
    c.subscribeCrosshairMove(onMove)
    chart.current = c
    return () => {
      c.unsubscribeCrosshairMove(onMove)
      c.remove()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    byTime.current = new Map(candles.map((c) => [toTime(c.time), c]))
    priceSeries.current?.setData(candles.map((c) => ({ time: toTime(c.time), value: copperToGold(c.close) })))
    chart.current?.timeScale().fitContent()
  }, [candles])

  return (
    <div className="chart-wrap">
      <div className="chart" ref={container} />
      {hover && (
        <div className="chart-card" style={{ left: hover.x, top: hover.y, width: CARD_WIDTH }}>
          <div className="muted chart-card-date">{formatWhen(hover.candle.time, interval)}</div>
          <Money copper={hover.candle.close} />
          <div className="muted chart-card-listed">{formatQuantity(Math.round(hover.candle.avgQuantity))} listed</div>
        </div>
      )}
    </div>
  )
}

function formatWhen(iso: string, interval: CandleInterval): string {
  const date = new Date(iso)
  return interval === 'day'
    ? date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    : date.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
