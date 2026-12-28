import { Draft } from '@/components/Draft'
import { PageSkeleton } from '@/components/PageSkeleton'
import { isPublicationKind } from '@/lib/publication-kind'
import { Suspense } from 'react'

export const metadata = { title: 'Write · Memorioso' }

const DraftContent = async ({ params, searchParams }: {
  params: Promise<{ draftId: string }>
  searchParams: Promise<{ type?: string; revise?: string; sign?: string }>
}) => {

  const resolvedParams = await params
  const draftIdParam: string | null = !resolvedParams.draftId || resolvedParams.draftId === 'new' ? null : resolvedParams.draftId

  const { type, revise, sign } = await searchParams
  const initialType = isPublicationKind(type) ? type : null

  return <Draft draftId={draftIdParam} initialType={initialType} revisionSourceId={revise} initialReview={sign === '1'} />
}

const Page = ({ params, searchParams }: {
  params: Promise<{ draftId: string }>
  searchParams: Promise<{ type?: string; revise?: string; sign?: string }>
}) => (
  <Suspense fallback={<PageSkeleton />}>
    <DraftContent params={params} searchParams={searchParams} />
  </Suspense>
)

export default Page
