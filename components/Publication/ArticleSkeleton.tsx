import { RightPanePortal } from '@/components/SiteChrome/RightPanePortal'
import { Skeleton } from '@/components/ui/skeleton'
import { READING_MEASURE_CLASS } from './prose-class'
import { TextLines, VerificationSkeleton } from './skeleton-parts'

export const ArticleSkeleton = () => (
  <>
    <RightPanePortal>
      <VerificationSkeleton />
    </RightPanePortal>

    <article
      aria-busy="true"
      aria-label="Loading article"
      className="pb-16 pt-5 sm:pb-20 sm:pt-8 xl:pt-12"
    >
      <header className="text-center">
        <Skeleton className="mx-auto h-10 w-4/5 max-w-[30rem] rounded-lg sm:h-12" />
        <Skeleton className="mx-auto mt-4 h-5 w-2/5 max-w-56" />
        <Skeleton className="mx-auto mt-6 h-3 w-48" />
        <div className="mt-4 flex justify-center xl:hidden">
          <Skeleton className="h-10 w-36 rounded-md" />
        </div>
      </header>

      <div className={READING_MEASURE_CLASS}>
        <div className="my-7 h-px bg-border sm:my-9" />

        <div className="space-y-8">
          <TextLines widths={['w-full', 'w-[96%]', 'w-[89%]', 'w-[62%]']} />
          <TextLines widths={['w-full', 'w-[93%]', 'w-[97%]', 'w-[74%]']} />
          <TextLines widths={['w-[95%]', 'w-[86%]', 'w-[55%]']} />
        </div>

        <Skeleton className="mx-auto mt-10 h-7 w-7 rounded-full" />
        <div className="mt-10"><VerificationSkeleton compact /></div>
      </div>
    </article>
  </>
)
