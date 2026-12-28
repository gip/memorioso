import { resolvePublicationAccess } from '@/lib/access/publication-access'
import { buildGatedTeaser } from '@/lib/access/teaser'
import { publicationContentPath } from '@/lib/publication-kind'
import type { PublicationKind } from '@/types'
import { ArticleProse, ShortProse } from './prose'
import { ARTICLE_PROSE_CLASS } from './prose-class'
import { UnlockButton } from './UnlockButton'

/**
 * Dynamic: reads cookies and headers to decide what this viewer may see, so it must
 * stay inside a Suspense boundary and out of any `'use cache'` scope.
 */
export const GatedBody = async ({
  publicationId,
  kind,
  html,
}: {
  publicationId: string
  kind: PublicationKind
  html: string
}) => {
  const decision = await resolvePublicationAccess(publicationId)

  if (decision.allowed) {
    return kind === 'short' ? <ShortProse html={html} /> : <ArticleProse html={html} />
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '')
  // Null when this deployment has no x402 configuration: the wall is sign-in only,
  // and offering a price nobody can pay would be a lie.
  const { priceUsd } = decision

  return (
    <div>
      <div className="relative">
        <p className={ARTICLE_PROSE_CLASS}>
          {buildGatedTeaser(html)}
        </p>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-background"
        />
      </div>

      <div className="mt-6 space-y-4 rounded-lg border bg-muted/50 p-6">
        <div>
          <p className="text-lg font-semibold">The rest is for verified humans</p>
          <p className="mt-1 text-base leading-relaxed text-muted-foreground">
            Sign in with World ID to keep reading. It is free, and does not reveal who you are.
          </p>
        </div>
        <UnlockButton />
        {priceUsd && (
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">Reading as an agent?</summary>
            <p className="mt-2 leading-relaxed">
              Fetch <code className="break-all text-xs">{`${appUrl}${publicationContentPath(publicationId)}`}</code> and
              pay ${priceUsd} in USDC over x402. The endpoint answers <code className="text-xs">402</code> with
              its payment requirements.
            </p>
          </details>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          This limits reading on Memorioso only. Libro’s public API may still expose the complete
          signed publication.
        </p>
      </div>
    </div>
  )
}
