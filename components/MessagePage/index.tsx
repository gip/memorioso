import type { ReactNode } from 'react'
import { PageHeader } from '@/components/PageHeader'

/** A page with nothing on it but a message: not found, failed to load. */
export const MessagePage = ({ title, children, actions, footnote }: {
  title: string
  children: ReactNode
  actions?: ReactNode
  footnote?: ReactNode
}) => (
  <div>
    <PageHeader title={title} description={children} />
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    {footnote && <p className="mt-8 text-xs text-muted-foreground">{footnote}</p>}
  </div>
)
