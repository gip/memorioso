import Link from 'next/link'
import { LatestPublications } from '@/components/LatestPublications'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'

const Page = () => (
  <>
    <PageHeader
      title={<em>For Human Creativity</em>}
      description="Publish writing that anyone can verify was signed by a real person."
    />
    <div className="flex flex-wrap gap-2">
      <Button asChild><Link href="/d/new">Start writing</Link></Button>
      <Button variant="ghost" asChild><Link href="/how-it-works">How it works</Link></Button>
    </div>

    <section aria-labelledby="latest-heading" className="mt-12">
      <div className="flex items-baseline justify-between gap-4 border-b pb-3">
        <h2 id="latest-heading" className="text-lg font-semibold">Latest articles</h2>
        <Link href="/latest" className="text-sm text-blurple hover:underline">See all</Link>
      </div>
      <LatestPublications pageSize={5} />
    </section>
  </>
)

export default Page
