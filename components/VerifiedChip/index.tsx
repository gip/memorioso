// The one authorship marker on a feed card.

import { MemMark } from '@/components/MemMark'

const HUMAN_LABEL = 'Signed by a human'
const LEGACY_LABEL = 'Legacy signature'

// The common cases read short on a row; agent work keeps its full label.
const SHORT_LABEL: Record<string, string> = {
  [HUMAN_LABEL]: 'Human',
  [LEGACY_LABEL]: 'Legacy',
}

export const VerifiedChip = ({ label = HUMAN_LABEL }: { label?: string }) => {
  // A legacy proof can no longer be checked, so it does not wear the proof color.
  const isLegacy = label === LEGACY_LABEL
  const short = SHORT_LABEL[label]
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium ${isLegacy ? 'text-muted-foreground' : 'text-blurple'}`}>
      <MemMark size={14} className={isLegacy ? 'text-muted-foreground/60' : undefined} />
      {short ? (
        <>
          <span aria-hidden>{short}</span>
          <span className="sr-only">{label}</span>
        </>
      ) : label}
    </span>
  )
}
