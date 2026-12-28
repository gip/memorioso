// One row in any list of writing, published or not: what it says, then a quiet
// line of metadata. Rows are divided by a rule rather than boxed.

import type { ReactNode } from 'react'
import Link from 'next/link'

type TextListCardProps = {
  href: string
  title: string
  /** Stands in for the title of a short, which has none. */
  excerpt?: string
  subtitle?: string
  meta: ReactNode
}

export const TextListCard = ({ href, title, excerpt, subtitle, meta }: TextListCardProps) => (
  <Link href={href} className="group block border-b py-5">
    {title.trim() ? (
      <div className="spectral line-clamp-2 text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-blurple">
        {title}
      </div>
    ) : (
      <div className="line-clamp-3 text-base text-foreground transition-colors group-hover:text-blurple">{excerpt}</div>
    )}
    {subtitle && <div className="mt-1 line-clamp-2 text-sm text-muted-foreground">{subtitle}</div>}
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">{meta}</div>
  </Link>
)
