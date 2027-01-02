import { Skeleton } from '@/components/ui/skeleton'

/** The editor's save bar and page, before the draft is ready to type in. */
export const EditorSkeleton = () => (
  <div role="status" aria-label="Loading editor" className="pb-10 pt-2 sm:py-4">
    <div className="flex h-14 items-center justify-end border-b">
      <Skeleton className="h-9 w-28 sm:h-10" />
    </div>
    <Skeleton className="mt-10 h-11 w-2/5" />
    <Skeleton className="mt-5 h-5 w-3/5" />
    <Skeleton className="mt-10 h-4 w-full" />
    <Skeleton className="mt-3 h-4 w-11/12" />
    <Skeleton className="mt-3 h-4 w-3/5" />
  </div>
)
