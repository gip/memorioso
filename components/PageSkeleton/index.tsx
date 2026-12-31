import { Skeleton } from '@/components/ui/skeleton'
import { TextListSkeleton } from '@/components/TextListCard/Skeleton'

/** A page title followed by a list, for routes that wait on the request. */
export const PageSkeleton = ({ centered = false, rows = 3 }: { centered?: boolean; rows?: number }) => (
  <div aria-busy="true" className="py-8">
    <div className={`mb-8 flex flex-col gap-3 ${centered ? 'items-center' : ''}`}>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-4 w-64 max-w-full" />
    </div>
    {rows > 0 && <TextListSkeleton rows={rows} />}
  </div>
)
