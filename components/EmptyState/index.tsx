import type { ReactNode } from 'react'

export const EmptyState = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-start gap-4 py-8 text-sm text-muted-foreground">
    <p>{children}</p>
    {action}
  </div>
)
