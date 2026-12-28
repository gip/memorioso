import { Skeleton } from '@/components/ui/skeleton'

export const BylineSkeleton = () => (
  <div className="flex items-center justify-between gap-4">
    <Skeleton className="h-4 w-56" />
    <Skeleton className="h-8 w-20" />
  </div>
)

export const TextLines = ({
  widths,
  lineClassName = 'h-4',
}: {
  widths: string[]
  lineClassName?: string
}) => (
  <div className="space-y-3">
    {widths.map((width, index) => (
      <Skeleton key={`${width}-${index}`} className={`${lineClassName} ${width}`} />
    ))}
  </div>
)
