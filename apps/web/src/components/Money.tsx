/**
 * A price as amounts with gold, silver and copper coin icons, like the in-game money display.
 * Screen readers get the words ("12 gold 5 silver 60 copper") instead of the icons.
 */
import { splitCopper } from '../lib/money'
import { Coin, type Metal } from './Coin'

export function Money({ copper }: { copper: string }) {
  const { gold, silver, copper: c } = splitCopper(copper)
  const pad = (n: bigint) => n.toString().padStart(2, '0')
  const parts: [Metal, string][] = []
  if (gold > 0n) parts.push(['gold', gold.toLocaleString('en-US')])
  if (gold > 0n || silver > 0n) parts.push(['silver', gold > 0n ? pad(silver) : silver.toString()])
  parts.push(['copper', gold > 0n || silver > 0n ? pad(c) : c.toString()])

  return (
    <span
      className="money"
      role="img"
      aria-label={parts.map(([metal, amount]) => `${amount} ${metal}`).join(' ')}
      title={`${BigInt(copper).toLocaleString('en-US')} copper`}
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
