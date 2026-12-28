import { Skeleton } from '@/components/ui/skeleton'
import { PublicationBodySkeleton } from './BodySkeleton'
import { BylineSkeleton } from './skeleton-parts'

export const ArticleSkeleton = () => (
  <article aria-busy="true" aria-label="Loading article">
    <header className="mb-8 border-b pb-6">
      <Skeleton className="h-10 w-4/5 sm:h-12" />
      <Skeleton className="mb-6 mt-4 h-5 w-3/5" />
      <BylineSkeleton />
    </header>
    <PublicationBodySkeleton />
  </article>
)
