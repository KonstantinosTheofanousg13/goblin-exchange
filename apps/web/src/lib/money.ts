/**
 * WoW money: 1 gold = 100 silver = 10,000 copper.
 * The API sends copper as a decimal string (it can exceed 2^53), so the
 * formatting here uses BigInt and never goes through floating point.
 */
const COPPER_PER_SILVER = 100n
const COPPER_PER_GOLD = 10_000n

export interface Coins {
  gold: bigint
  silver: bigint
  copper: bigint
}

export function splitCopper(copper: string): Coins {
  const total = BigInt(copper)
  return {
    gold: total / COPPER_PER_GOLD,
    silver: (total % COPPER_PER_GOLD) / COPPER_PER_SILVER,
    copper: total % COPPER_PER_SILVER,
  }
}

export const COMPACT_FROM_GOLD = 1_000n

export type Metal = 'gold' | 'silver' | 'copper'

/** Coins to show for a price, biggest first; `compact` keeps only gold from 1,000 gold up. */
export function moneyParts(copper: string, compact = false): [Metal, string][] {
  const { gold, silver, copper: c } = splitCopper(copper)
  const pad = (n: bigint) => n.toString().padStart(2, '0')
  if (compact && gold >= COMPACT_FROM_GOLD) return [['gold', gold.toLocaleString('en-US')]]
  const parts: [Metal, string][] = []
  if (gold > 0n) parts.push(['gold', gold.toLocaleString('en-US')])
  if (gold > 0n || silver > 0n) parts.push(['silver', gold > 0n ? pad(silver) : silver.toString()])
  parts.push(['copper', gold > 0n || silver > 0n ? pad(c) : c.toString()])
  return parts
}

/** "1,234g 05s 07c". Leading zero units are dropped: "5s 07c", "7c". */
export function formatMoney(copper: string): string {
  const { gold, silver, copper: c } = splitCopper(copper)
  const pad = (n: bigint) => n.toString().padStart(2, '0')
  if (gold > 0n) return `${gold.toLocaleString('en-US')}g ${pad(silver)}s ${pad(c)}c`
  if (silver > 0n) return `${silver}s ${pad(c)}c`
  return `${c}c`
}

/**
 * Copper string → gold as a float, for chart axes only (charts need numbers).
 * Fine for plotting: even at the 10M gold cap this keeps 4 decimals.
 */
export function copperToGold(copper: string): number {
  return Number(BigInt(copper)) / Number(COPPER_PER_GOLD)
}

/** Gold float (from a chart) → "1,234.56g". */
export function formatGold(gold: number): string {
  const digits = gold >= 100 ? 0 : gold >= 1 ? 2 : 4
  return `${gold.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}g`
}

/** Gold float → short chart axis label in the biggest unit: "1,234g", "12.50g", "80s", "45c". */
export function formatAxisPrice(gold: number): string {
  if (gold === 0) return '0'
  if (gold >= 1) return formatGold(gold).replace(/\.00g$/, 'g')
  const silver = gold * 100
  if (silver >= 1) return `${Number(silver.toFixed(silver >= 10 ? 0 : 1))}s`
  return `${Math.round(gold * 10_000)}c`
}

/**
 * +12.50% / -3.25% / — . From 1,000% on, no decimals and compact like quantities
 * (+1,235% / +740k% / +2.12M%): two decimals mean nothing there, and the extra
 * width squeezes the item names in narrow tables.
 */
export function formatChange(percent: number | null): string {
  if (percent === null) return '—'
  const sign = percent > 0 ? '+' : percent < 0 ? '-' : ''
  const magnitude = Math.abs(percent)
  if (magnitude < 1000) return `${percent > 0 ? '+' : ''}${percent.toFixed(2)}%`
  return `${sign}${formatQuantity(Math.round(magnitude))}%`
}

/** 1234 → "1,234", 1234567 → "1.23M" */
export function formatQuantity(quantity: number): string {
  if (quantity >= 1_000_000) return `${(quantity / 1_000_000).toFixed(2)}M`
  if (quantity >= 100_000) return `${(quantity / 1_000).toFixed(0)}k`
  return quantity.toLocaleString('en-US')
}
