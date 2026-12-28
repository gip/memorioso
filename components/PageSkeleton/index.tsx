import { Skeleton } from '@/components/ui/skeleton'

export const RowsSkeleton = ({ rows = 3 }: { rows?: number }) => (
  <div aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="space-y-3 border-b py-5">
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    ))}
  </div>
)

export const PageSkeleton = () => (
  <div>
    <Skeleton className="mb-8 h-9 w-56" />
    <RowsSkeleton />
  </div>
)
