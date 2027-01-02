import type { ReactNode } from 'react'

/** The one page title. Every page that is not itself a publication starts with it. */
export const PageHeader = ({ title, description, action }: {
  title: ReactNode
  description?: ReactNode
  /** The page's main action, beside the title. */
  action?: ReactNode
}) => (
  <header className="mb-8 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
    <div className="min-w-0 max-w-xl">
      <h1 className="spectral text-pretty break-words text-title font-semibold text-foreground">{title}</h1>
      {description && (
        <div className="mt-2 text-pretty text-base leading-relaxed text-muted-foreground">{description}</div>
      )}
    </div>
    {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
  </header>
)
