import { BylineSkeleton, TextLines } from './skeleton-parts'

export const ShortSkeleton = () => (
  <article aria-busy="true" aria-label="Loading short">
    <div className="mb-8 border-b pb-6"><BylineSkeleton /></div>
    <TextLines widths={['w-full', 'w-[92%]', 'w-[97%]', 'w-[68%]']} lineClassName="h-6 sm:h-7" />
  </article>
)
