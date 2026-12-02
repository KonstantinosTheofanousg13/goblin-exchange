/**
 * A price as amounts with gold, silver and copper coin icons, like the in-game money display.
 * `compact` (tables) shows only gold for big prices; hovering always shows the exact amount.
 */
import { formatMoney, moneyParts } from '../lib/money'
import { Coin } from './Coin'

export function Money({ copper, compact = false }: { copper: string; compact?: boolean }) {
  const parts = moneyParts(copper, compact)
  return (
    <span
      className="money"
      role="img"
      aria-label={parts.map(([metal, amount]) => `${amount} ${metal}`).join(' ')}
      title={formatMoney(copper)}
    >
      {parts.map(([metal, amount]) => (
        <span key={metal} className="coin" aria-hidden="true">
          {amount}
          <Coin metal={metal} />
        </span>
      ))}
    </span>
  )
}
