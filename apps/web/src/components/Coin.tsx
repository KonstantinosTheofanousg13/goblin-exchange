/**
 * A small tilted, shiny coin (gold, silver or copper) drawn as SVG, in the style of the
 * in-game currency icons: a shaded face, a darker edge for thickness and a highlight.
 */
import { useId } from 'react'

export type Metal = 'gold' | 'silver' | 'copper'

const COLORS: Record<Metal, { light: string; mid: string; dark: string; edge: string }> = {
  gold: { light: '#fff6b8', mid: '#f1c040', dark: '#a8740d', edge: '#6e4a06' },
  silver: { light: '#ffffff', mid: '#c9ced6', dark: '#7d848f', edge: '#4a5059' },
  copper: { light: '#ffd6b0', mid: '#d98a52', dark: '#8f4a1f', edge: '#5a2a10' },
}

export function Coin({ metal }: { metal: Metal }) {
  const gradientId = `coin-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const { light, mid, dark, edge } = COLORS[metal]
  return (
    <svg className="coin-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={gradientId} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor={light} />
          <stop offset="55%" stopColor={mid} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
      </defs>
      <g transform="rotate(-25 8 8)">
        <ellipse cx="8" cy="9.3" rx="6.6" ry="5.2" fill={edge} />
        <ellipse cx="8" cy="8" rx="6.6" ry="5.2" fill={`url(#${gradientId})`} />
        <ellipse
          cx="8"
          cy="8"
          rx="4.8"
          ry="3.7"
          fill="none"
          stroke={dark}
          strokeOpacity="0.4"
          strokeWidth="0.6"
        />
        <ellipse cx="5.6" cy="6.1" rx="1.9" ry="0.9" fill="#ffffff" opacity="0.6" />
      </g>
    </svg>
  )
}
