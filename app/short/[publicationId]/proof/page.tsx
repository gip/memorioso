import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CanonicalProofPage, canonicalPublicationMetadata } from '@/components/CanonicalPublicationPage'
import { ProofSkeleton } from '@/components/Proof/ProofSkeleton'

export const prefetch = 'partial'

type Params = Promise<{ publicationId: string }>

export const generateMetadata = async ({ params }: { params: Params }): Promise<Metadata> => {
  const { publicationId } = await params
  return canonicalPublicationMetadata(publicationId, 'short', true)
}

async function ShortProof({ params }: { params: Params }) {
  const { publicationId } = await params
  return <CanonicalProofPage publicationId={publicationId} expectedKind="short" />
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ProofSkeleton />}>
      <ShortProof params={params} />
    </Suspense>
  )
}
