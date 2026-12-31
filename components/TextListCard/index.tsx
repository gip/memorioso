// Shared list card for feeds (publications and drafts). Same component on every
// surface: serif title, optional summary, and a meta row that ends with the
// authorship chip (signed) or is an "Unsigned draft" marker.

import type { ReactNode } from 'react'
import Link from 'next/link'
import { PublicationLink } from './PublicationLink'
import { VerifiedChip } from '@/components/VerifiedChip'

type TextListCardProps = {
  title: string
  excerpt?: string
  subtitle?: string
  signed?: boolean
  authorshipLabel?: string
  /** Leading meta for signed items, e.g. "@caleb · 3 days ago" or "Caleb North · 2h ago". */
  metaText?: ReactNode
  href?: string
  prefetch?: 'visible' | 'intent' | false
  onClick?: () => void
}

const CardBody = ({ title, excerpt, subtitle, signed = true, metaText, authorshipLabel }: TextListCardProps) => {
  const hasTitle = Boolean(title.trim())
  const summary = subtitle || (hasTitle ? excerpt : undefined)
  return (
    <>
      {hasTitle ? (
        <div className="spectral line-clamp-2 text-pretty break-words text-heading font-semibold text-foreground decoration-1 underline-offset-4 group-hover:underline">
          {title}
        </div>
      ) : (
        <div className="line-clamp-3 break-words text-base leading-relaxed text-foreground">
          {excerpt}
        </div>
      )}
      {summary && (
        <div className="mt-2 line-clamp-2 break-words text-base leading-relaxed text-muted-foreground">{summary}</div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
        {signed ? (
          <>
            {metaText && (
              <>
                <span>{metaText}</span>
                <span aria-hidden>·</span>
              </>
            )}
            <VerifiedChip label={authorshipLabel} />
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
            Unsigned draft
          </span>
        )}
      </div>
    </>
  )
}

// The hairline stays on the text column while the hover surface reaches past it.
const ROW_CLASS = 'border-b border-input py-1'
const SURFACE_CLASS =
  'group -mx-3 block cursor-pointer rounded-lg px-3 py-5 transition-colors duration-150 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const CardSurface = (props: TextListCardProps) => {
  const body = <CardBody {...props} />
  if (!props.href) return <div className={SURFACE_CLASS} onClick={props.onClick}>{body}</div>
  if (props.prefetch) {
    return (
      <PublicationLink href={props.href} className={SURFACE_CLASS} eager={props.prefetch === 'visible'}>
        {body}
      </PublicationLink>
    )
  }
  return <Link href={props.href} prefetch={props.prefetch} className={SURFACE_CLASS}>{body}</Link>
}

export const TextListCard = (props: TextListCardProps) => (
  <div className={ROW_CLASS}><CardSurface {...props} /></div>
)
