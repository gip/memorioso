// Shared list card for feeds (publications and drafts). Same component on every
// surface: serif title, optional subtitle, and a meta row that is either the
// "Signed by a human" chip (signed) or an "Unsigned draft" marker.

import type { ReactNode } from 'react'
import Link from 'next/link'
import { PublicationLink } from './PublicationLink'
import { MemMark } from '@/components/MemMark'
import { VerifiedChip } from '@/components/VerifiedChip'

type TextListCardProps = {
  title: string
  excerpt?: string
  subtitle?: string
  signed?: boolean
  authorshipLabel?: string
  /** Trailing meta for signed items, e.g. "@caleb · 3 days ago" or "Caleb North · 2h ago". */
  metaText?: ReactNode
  href?: string
  prefetch?: 'visible' | 'intent' | false
  onClick?: () => void
}

const CardBody = ({ title, excerpt, subtitle, signed = true, metaText, authorshipLabel }: TextListCardProps) => (
  <div className="flex items-start gap-3">
    <div className="min-w-0 flex-1">
      {title.trim() ? (
        <div className="spectral line-clamp-2 text-lg font-semibold leading-tight text-foreground">
          {title}
        </div>
      ) : (
        <div className="line-clamp-2 text-sm font-normal leading-snug text-foreground">
          {excerpt}
        </div>
      )}
      {subtitle && (
        <div className="mt-0.5 truncate text-sm text-muted-foreground">{subtitle}</div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5">
        {signed ? (
          <>
            <VerifiedChip label={authorshipLabel} />
            {metaText && (
              <>
                <span className="text-xs text-muted-foreground">·</span>
                <span className="text-xs text-muted-foreground">{metaText}</span>
              </>
            )}
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
            Unsigned draft
          </span>
        )}
      </div>
    </div>
    {signed && <MemMark size={20} className="shrink-0 text-blurple opacity-90" />}
  </div>
)

export const TextListCard = (props: TextListCardProps) => {
  const className =
    'block rounded-xl border bg-card px-4 py-3.5 shadow-sm transition hover:border-blurple/30 hover:shadow-md cursor-pointer'

  if (props.href) {
    const body = <CardBody {...props} />
    if (props.prefetch) {
      return (
        <PublicationLink href={props.href} className={className} eager={props.prefetch === 'visible'}>
          {body}
        </PublicationLink>
      )
    }
    return <Link href={props.href} prefetch={props.prefetch} className={className}>{body}</Link>
  }

  return (
    <div className={className} onClick={props.onClick}>
      <CardBody {...props} />
    </div>
  )
}
