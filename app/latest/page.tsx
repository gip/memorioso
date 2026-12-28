import { Suspense } from 'react'
import { LatestPublications } from '@/components/LatestPublications'
import { PageHeader } from '@/components/PageHeader'
import { RowsSkeleton } from '@/components/PageSkeleton'
import { LinkTabs } from '@/components/Tabs'
import type { PublicationFeedKind } from '@/lib/publication-kind'

export const metadata = { title: 'Read · Memorioso' }

const tabs: Array<{ label: string; value: PublicationFeedKind; href: string }> = [
  { label: 'Articles', value: 'article', href: '/latest' },
  { label: 'Shorts', value: 'short', href: '/latest?type=short' },
  { label: 'All', value: 'all', href: '/latest?type=all' },
]

const LatestContent = async ({ searchParams }: { searchParams: Promise<{ type?: string }> }) => {
  const { type: requestedType } = await searchParams
  const type: PublicationFeedKind = requestedType === 'short' || requestedType === 'all'
    ? requestedType
    : 'article'

  return (
    <>
      <LinkTabs label="Publication type" tabs={tabs} active={type} />
      <LatestPublications key={type} type={type} pageSize={20} />
    </>
  )
}

const Page = ({ searchParams }: { searchParams: Promise<{ type?: string }> }) => (
  <>
    <PageHeader title="Read" />
    <Suspense fallback={<RowsSkeleton rows={5} />}>
      <LatestContent searchParams={searchParams} />
    </Suspense>
  </>
)

export default Page
