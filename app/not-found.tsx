import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-20 text-center sm:py-28">
      <div className="max-w-xl">
        <h1 className="spectral text-pretty text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
          Page not found.
        </h1>
        <p className="mx-auto mt-5 max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
          There is nothing at this address. The link may be mistyped or out of date.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild><Link href="/latest">Browse articles</Link></Button>
          <Button asChild variant="ghost"><Link href="/">Back to Memorioso</Link></Button>
        </div>
      </div>
    </main>
  )
}
