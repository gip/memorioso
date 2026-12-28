// The first feed page renders on the server; later pages load on scroll.

import { Suspense, type ReactNode } from 'react'
import { connection } from 'next/server'
import { libroServiceReadsEnabled } from '@/lib/libro-service/client'
import { getCachedLatestPublications } from '@/lib/db/publication-cache'
import { type PublicationFeedKind } from '@/lib/publication-kind'
import { EmptyState } from '@/components/EmptyState'
import { RowsSkeleton } from '@/components/PageSkeleton'
import { PublicationList } from '@/components/PublicationList'
import { PublicationCard } from './PublicationCard'

type LatestPublicationsProps = {
  /** Publications per page, and therefore how many show on arrival. */
  pageSize?: number
  type?: PublicationFeedKind
  empty?: ReactNode
}

const LatestPublicationsContent = async ({
  pageSize = 5,
  type = 'article',
  empty = 'Nothing has been published yet.',
}: LatestPublicationsProps) => {
  // Defer service reads until a request arrives, outside the cached query.
  if (process.env.DATABASE_URL && libroServiceReadsEnabled()) await connection()

  // One extra row tells us whether another page exists without a count. A build
  // host with no database (preview builds) prerenders without
  // a feed instead of failing the build; the check stays outside the cached call
  // so an empty feed is never what gets cached.
  const rows = process.env.DATABASE_URL
    ? await getCachedLatestPublications(pageSize + 1, 0, type)
    : []
  const publications = rows.slice(0, pageSize)

  if (publications.length === 0) return <EmptyState>{empty}</EmptyState>

  return (
    <div>
      {publications.map(publication => (
        <PublicationCard key={publication.id} publication={publication} />
      ))}
      {rows.length > pageSize && (
        <PublicationList
          endpoint={`/api/publications/latest?type=${type}`}
          pageSize={pageSize}
          initialOffset={publications.length}
        />
      )}
    </div>
  )
}

export const LatestPublications = (props: LatestPublicationsProps) => (
  <Suspense fallback={<RowsSkeleton />}>
    <LatestPublicationsContent {...props} />
  </Suspense>
)
