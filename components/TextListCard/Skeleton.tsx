import { Skeleton } from '@/components/ui/skeleton'

/** Placeholder rows with the same rhythm as TextListCard. */
export const TextListSkeleton = ({ rows = 2, label = 'Loading' }: { rows?: number; label?: string }) => (
  <div role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="border-b border-input py-6">
        <Skeleton className="h-7 w-3/5" />
        <Skeleton className="mt-3 h-5 w-11/12" />
        <Skeleton className="mt-4 h-4 w-40" />
      </div>
    ))}
  </div>
)
