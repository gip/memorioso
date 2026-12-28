import { Skeleton } from '@/components/ui/skeleton'

const FactRowSkeleton = () => (
  <div className="flex items-baseline gap-4 py-3">
    <Skeleton className="h-3 w-20 shrink-0" />
    <Skeleton className="h-3.5 w-40" />
  </div>
)

export const ProofSkeleton = () => (
  <article aria-busy="true" aria-label="Loading verification">
    <Skeleton className="h-4 w-36" />

    <Skeleton className="mt-4 h-9 w-2/3 max-w-72 rounded-lg" />

    <div className="mt-4 space-y-2">
      <Skeleton className="h-3.5 w-full max-w-md" />
      <Skeleton className="h-3.5 w-4/5 max-w-sm" />
    </div>

    <div className="mt-8 border-y">
      <dl className="divide-y divide-border">
        <FactRowSkeleton />
        <FactRowSkeleton />
        <FactRowSkeleton />
        <FactRowSkeleton />
      </dl>
    </div>

    <section className="mt-9">
      <Skeleton className="h-6 w-48" />
      <div className="mt-2 space-y-2">
        <Skeleton className="h-3.5 w-full max-w-lg" />
        <Skeleton className="h-3.5 w-3/5 max-w-xs" />
      </div>
      <Skeleton className="mt-4 h-10 w-full rounded-lg" />
    </section>
  </article>
)
