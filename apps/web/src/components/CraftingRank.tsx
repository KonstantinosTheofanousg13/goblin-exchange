/**
 * Crafting quality marker, like the in-game one: Midnight items (2 ranks) show a silver diamond
 * or a gold gem; older items (3 ranks) show 1 bronze, 2 silver or 3 gold diamonds.
 */
type Tone = 'bronze' | 'silver' | 'gold'

const TONES: Record<Tone, { light: string; dark: string }> = {
  bronze: { light: '#f0b48a', dark: '#8a4b25' },
  silver: { light: '#ffffff', dark: '#8d949e' },
  gold: { light: '#fff2a6', dark: '#c18a12' },
}

export function CraftingRank({ rank, ranks }: { rank: number | null; ranks: number | null }) {
  if (!rank || !ranks) return null
  const label = `Rank ${rank} of ${ranks}`
  if (ranks === 2) {
    return (
      <span className="crafting-rank" role="img" aria-label={label} title={label}>
        {rank === 1 ? <Diamond tone="silver" /> : <Gem />}
      </span>
    )
  }
  const tone: Tone = rank === 1 ? 'bronze' : rank === 2 ? 'silver' : 'gold'
  return (
    <span className="crafting-rank" role="img" aria-label={label} title={label}>
      {Array.from({ length: rank }, (_, i) => (
        <Diamond key={i} tone={tone} />
      ))}
    </span>
  )
}

function Diamond({ tone }: { tone: Tone }) {
  const { light, dark } = TONES[tone]
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M5 0.5 9.5 5 5 9.5 0.5 5Z" fill={dark} />
      <path d="M5 0.5 9.5 5 5 5 0.5 5Z" fill={light} opacity="0.9" />
    </svg>
  )
}

function Gem() {
  const { light, dark } = TONES.gold
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M5 0.5 9.5 3.8 7.8 9.5 2.2 9.5 0.5 3.8Z" fill={dark} />
      <path d="M5 0.5 9.5 3.8 5 5.5 0.5 3.8Z" fill={light} opacity="0.9" />
    </svg>
  )
}
