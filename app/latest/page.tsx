import Link from 'next/link'
import { LatestPublications } from '@/components/LatestPublications'
import { TextListSkeleton } from '@/components/TextListCard/Skeleton'
import type { PublicationFeedKind } from '@/lib/publication-kind'
import { Suspense } from 'react'

export const prefetch = 'partial'

export const metadata = { title: 'Browse articles · Memorioso' }

const tabs: Array<{ label: string; type: PublicationFeedKind; href: string }> = [
  { label: 'Articles', type: 'article', href: '/latest' },
  { label: 'Shorts', type: 'short', href: '/latest?type=short' },
  { label: 'All', type: 'all', href: '/latest?type=all' },
]

const Tabs = ({ active }: { active?: PublicationFeedKind }) => (
  <nav aria-label="Publication type" className="mb-1 flex gap-5 border-b">
    {tabs.map((tab) => (
      <Link
        key={tab.type}
        href={tab.href}
        prefetch={true}
        aria-current={tab.type === active ? 'page' : undefined}
        className={`-mb-px border-b-2 px-1 py-3 text-sm transition-colors ${
          tab.type === active
            ? 'border-blurple font-medium text-foreground'
            : 'border-transparent text-muted-foreground hover:text-foreground'
        }`}
      >
        {tab.label}
      </Link>
    ))}
  </nav>
)

const LatestContent = async ({ searchParams }: { searchParams: Promise<{ type?: string }> }) => {
  // Resolving the URL defers the feed until a request, including a per-link prefetch.
  const { type: requestedType } = await searchParams
  const type: PublicationFeedKind = requestedType === 'short' || requestedType === 'all'
    ? requestedType
    : 'article'

  return (
    <>
      <Tabs active={type} />
      <LatestPublications key={type} type={type} pageSize={20} showHeading={false} />
    </>
  )
}

const Page = ({ searchParams }: { searchParams: Promise<{ type?: string }> }) => (
  <main className="py-8">
    <h1 className="spectral mb-4 text-center text-title font-semibold">Browse</h1>
    <Suspense fallback={<><Tabs /><TextListSkeleton rows={6} label="Loading publications" /></>}>
      <LatestContent searchParams={searchParams} />
    </Suspense>
  </main>
)

export default Page
