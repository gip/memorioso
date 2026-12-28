import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

type ChoiceCardProps = {
  icon: ReactNode
  title: string
  note?: string
  busy?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}

/** One answer, whole: what it does and what it costs, on the thing you press. */
export const ChoiceCard = ({ icon, title, note, busy, disabled, onClick, children }: ChoiceCardProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors hover:border-blurple/40 hover:bg-blurple/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
  >
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blurple/10 text-blurple">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="flex items-baseline gap-2">
        <span className="text-base font-medium">{title}</span>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </span>
      <span className="mt-0.5 block text-sm text-muted-foreground">{children}</span>
    </span>
  </button>
)
