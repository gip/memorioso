import { WorldWalletProvider } from '@/components/WorldWalletProvider'
import { Draft } from '@/components/Draft'
import { isPublicationKind } from '@/lib/publication-kind'
import { EditorSkeleton } from '@/components/Draft/EditorSkeleton'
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

  return (
    <WorldWalletProvider>
      <Draft draftId={draftIdParam} initialType={initialType} revisionSourceId={revise} initialReview={sign === '1'} />
    </WorldWalletProvider>
  )
}

const Page = ({ params, searchParams }: {
  params: Promise<{ draftId: string }>
  searchParams: Promise<{ type?: string; revise?: string; sign?: string }>
}) => (
  <Suspense fallback={<EditorSkeleton />}>
    <DraftContent params={params} searchParams={searchParams} />
  </Suspense>
)

export default Page
