import Link from 'next/link'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { libroServiceReadsEnabled } from '@/lib/libro-service/client'
import { HomeDrafts } from '@/components/HomeDrafts'
import { LatestPublications } from '@/components/LatestPublications'
import { TextListSkeleton } from '@/components/TextListCard/Skeleton'

async function HomeFeed() {
  // Unlike /latest, the home page has no searchParams boundary to defer service reads.
  if (process.env.DATABASE_URL && libroServiceReadsEnabled()) await connection()
  return <LatestPublications className="mt-6 sm:mt-8" pageSize={5} />
}

const Page = () => (
  <main className="w-full min-w-0 pb-8 pt-4 sm:pt-8">
    <section className="spectral mx-auto w-full rounded-lg px-2 py-3 text-center text-lg leading-relaxed text-foreground sm:px-12 sm:py-7">
      <h1 className="text-title font-semibold">For Human Creativity</h1>
      <p className="mt-3 text-balance sm:mt-4">
        Memorioso protects human-created work, using World Network&apos;s{' '}
        <Link
          href="https://whitepaper.world.org/#proof-of-human-(poh)"
          className="text-blurple hover:underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          Proof of Human
        </Link>{' '}
        to ensure every user is a real person.
      </p>
      <Link
        href="/how-it-works"
        className="mt-3 inline-block font-sans text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:mt-4"
      >
        How it works <span aria-hidden>→</span>
      </Link>
    </section>

    <HomeDrafts />
    <Suspense fallback={<div className="mt-6 sm:mt-8"><TextListSkeleton rows={5} label="Loading latest articles" /></div>}><HomeFeed /></Suspense>
  </main>
)

export default Page
