import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const tones = {
  neutral: 'bg-muted/50',
  accent: 'border-blurple/20 bg-blurple/5',
  error: 'border-destructive/40 text-destructive',
}

/** A boxed message inside a page. Only an error interrupts a screen reader. */
export const Notice = ({ title, tone = 'neutral', className, children, ...props }: {
  title?: ReactNode
  tone?: keyof typeof tones
  className?: string
  children?: ReactNode
  'aria-label'?: string
}) => (
  <div
    role={tone === 'error' ? 'alert' : undefined}
    className={cn('rounded-lg border px-4 py-3 text-sm leading-relaxed', tones[tone], className)}
    {...props}
  >
    {title && <p className="font-medium">{title}</p>}
    {children}
  </div>
)
