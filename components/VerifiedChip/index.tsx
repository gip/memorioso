// The one authorship marker on a feed card.

import { MemMark } from '@/components/MemMark'

const HUMAN_LABEL = 'Signed by a human'

export const VerifiedChip = ({ label = HUMAN_LABEL }: { label?: string }) => (
  <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blurple">
    <MemMark size={14} />
    {/* Direct human work is the common case, so it reads short; agent work keeps its full label. */}
    {label === HUMAN_LABEL ? (
      <>
        <span aria-hidden>Human</span>
        <span className="sr-only">{label}</span>
      </>
    ) : label}
  </span>
)
