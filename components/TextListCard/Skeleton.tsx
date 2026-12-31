import { Skeleton } from '@/components/ui/skeleton'

/** Placeholder rows with the same rhythm as TextListCard. */
export const TextListSkeleton = ({ rows = 2, label = 'Loading' }: { rows?: number; label?: string }) => (
  <div role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="border-b py-5">
        <Skeleton className="h-6 w-3/5" />
        <Skeleton className="mt-2.5 h-4 w-11/12" />
        <Skeleton className="mt-3 h-3 w-40" />
      </div>
    ))}
  </div>
)
