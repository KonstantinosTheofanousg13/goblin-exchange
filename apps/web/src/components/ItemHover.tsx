/**
 * Hover card for an item, like the in-game item tooltip: icon, name in its quality colour,
 * category, prices, 24h change and listed amount. Loads the item summary on first hover
 * (shared cache with the rest of the app) and renders in a portal so panels never clip it.
 */
import { useQuery } from '@tanstack/react-query'
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../lib/api'
import { formatQuantity } from '../lib/money'
import { Change } from './Change'
import { CraftingRank } from './CraftingRank'
import { ItemIcon } from './ItemIcon'
import { Money } from './Money'

const SHOW_DELAY_MS = 200
const CARD_WIDTH = 280
const CARD_HEIGHT = 210

export function ItemHover({ id, className, children }: { id: number; className?: string; children: ReactNode }) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = (target: HTMLElement) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAnchor(target.getBoundingClientRect()), SHOW_DELAY_MS)
  }
  const hide = () => {
    window.clearTimeout(timer.current)
    setAnchor(null)
  }

  useEffect(() => {
    if (!anchor) return
    window.addEventListener('scroll', hide, true)
    return () => window.removeEventListener('scroll', hide, true)
  }, [anchor])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <span
      className={className}
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={hide}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={hide}
    >
      {children}
      {anchor && createPortal(<ItemCard id={id} anchor={anchor} />, document.body)}
    </span>
  )
}

function ItemCard({ id, anchor }: { id: number; anchor: DOMRect }) {
  const summary = useQuery({
    queryKey: ['item', id],
    queryFn: ({ signal }) => api.itemSummary(id, signal),
  })
  const item = summary.data
  const category = [item?.className, item?.subclassName].filter(Boolean).join(' › ')

  return (
    <div className="item-card" role="tooltip" style={position(anchor)}>
      {summary.isPending && <span className="muted">Loading…</span>}
      {summary.isError && <span className="muted">No price data for this item.</span>}
      {item && (
        <>
          <div className="item-card-head">
            <ItemIcon name={item.name} icon={item.icon} quality={item.quality} />
            <div>
              <div className={`item-name quality-${(item.quality ?? 'common').toLowerCase()}`}>
                {item.name ?? `Item #${item.itemId}`}
                <CraftingRank rank={item.craftingRank} ranks={item.craftingRanks} />
              </div>
              {category && <div className="muted item-card-category">{category}</div>}
            </div>
          </div>
          <dl className="item-card-stats">
            <dt>Market price</dt>
            <dd>
              <Money copper={item.marketPrice} />
            </dd>
            <dt>Lowest listing</dt>
            <dd>
              <Money copper={item.minPrice} />
            </dd>
            <dt>24h change</dt>
            <dd>
              <Change percent={item.change24hPercent} />
            </dd>
            <dt>Listed</dt>
            <dd>
              {formatQuantity(item.totalQuantity)} in {item.listingCount.toLocaleString('en-US')} listings
            </dd>
          </dl>
        </>
      )}
    </div>
  )
}

function position(anchor: DOMRect): CSSProperties {
  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - CARD_WIDTH - 8))
  const fitsBelow = anchor.bottom + 8 + CARD_HEIGHT <= window.innerHeight
  return fitsBelow
    ? { left, top: anchor.bottom + 8, width: CARD_WIDTH }
    : { left, top: anchor.top - 8, width: CARD_WIDTH, transform: 'translateY(-100%)' }
}
