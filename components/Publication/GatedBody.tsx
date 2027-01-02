import { connection } from 'next/server'
import { resolvePublicationAccess } from '@/lib/access/publication-access'
import { buildGatedTeaser } from '@/lib/access/teaser'
import { publicationContentPath } from '@/lib/publication-path'
import type { PublicationKind } from '@/types'
import { ArticleProse, ShortProse } from './prose'
import { UnlockDialog } from './UnlockDialog'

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
  // Never prefetch the unlocked body, even with a signed-in session.
  await connection()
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
        <p className="publication-prose spectral text-reading text-foreground">
          {buildGatedTeaser(html)}
        </p>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-background"
        />
      </div>

      <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/50 px-5 py-8 text-center">
        <p className="text-sm font-semibold text-foreground">
          The author gated the rest of this publication
        </p>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          Sign in with World ID to read it — it is free, and proving you are a real person
          is all it takes.
          {priceUsd ? ` Agents can pay $${priceUsd} in USDC over x402 instead.` : ''}
        </p>
        <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
          This is a Memorioso presentation gate, not confidentiality: Libro’s canonical
          public API may expose the complete signed publication.
        </p>
        <UnlockDialog
          contentEndpoint={`${appUrl}${publicationContentPath(publicationId)}`}
          priceUsd={priceUsd}
        />
      </div>
    </div>
  )
}
