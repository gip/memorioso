import Link from 'next/link'
import { PublicationRecord as PublicationType, Proof as ProofType } from '@/lib/db/objects'
import {
  isImportedProof,
  isLibroAgentProof,
  isLegacyPublication,
  LEGACY_VERIFICATION_UNAVAILABLE_MESSAGE,
} from '@/lib/publication-status'
import { MemMark } from '@/components/MemMark'
import { HumanSeal } from '@/components/HumanSeal'
import { PublicationTimestamp } from '@/components/PublicationTimestamp'
import { Notice } from '@/components/Notice'
import { VerifiedChip } from '@/components/VerifiedChip'
import {
  isV2Publication,
  isSimpleTextPublication,
  manifestElementId,
  serializeManifestForHtml,
  type LibroEmbedManifestV1,
} from '@libro/core'
import {
  buildLibroEmbedSnippet,
  buildLibroTextSnippet,
  sanitizeLibroEmbedHtml,
} from '@/lib/libro/embed'
import { CopyEmbedButton } from './CopyEmbedButton'
import { ShareButtons } from './ShareButtons'
import { FreshPublicationNotice } from './FreshPublicationNotice'
import { getPublicationKind } from '@/lib/publication-kind'
import { ArticleProse, ShortProse } from './prose'
import { ARTICLE_PROSE_CLASS } from './prose-class'
import { Suspense, type ReactNode } from 'react'

const authorshipLabel = (isAgentAuthored: boolean) =>
  isAgentAuthored ? 'Human-authorized agent' : 'Signed by a human'

/** Who, when, and on what authority: one line, the same on every publication. */
const PublicationByline = ({
  authorHandle,
  publicationDate,
  revisionNumber,
  label,
  verifyHref,
}: {
  authorHandle: string
  publicationDate: Date | string | number
  revisionNumber: number
  label: string
  verifyHref?: string
}) => (
  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
    <p>
      <Link href={`/@${authorHandle}`} className="font-medium text-foreground hover:underline">
        @{authorHandle}
      </Link>
      <span>{revisionNumber > 1 ? ' · Updated ' : ' · '}</span>
      <PublicationTimestamp date={publicationDate} style="date" />
      {revisionNumber > 1 && <span> · Version {revisionNumber}</span>}
    </p>
    <VerifiedChip href={verifyHref} label={label} />
  </div>
)

/** Closes the text: the seal, the way to check it, and the ways to quote it. */
const PublicationVerification = ({
  isAgentAuthored,
  verifyHref,
  embedSnippet,
  textSnippet,
}: {
  isAgentAuthored: boolean
  verifyHref?: string
  embedSnippet: string | null
  textSnippet: string | null
}) => (
  <section aria-label="Publication verification" className="mt-12 flex flex-col items-center gap-3 border-t pt-10 text-center">
    {isAgentAuthored ? (
      <>
        <MemMark size={44} />
        <p className="text-sm font-medium">{authorshipLabel(true)}</p>
      </>
    ) : (
      <HumanSeal id="publication-seal" size={112} />
    )}
    {verifyHref && <Link href={verifyHref} className="text-sm font-medium text-blurple hover:underline">View proof</Link>}
    {embedSnippet && textSnippet && <CopyEmbedButton snippet={embedSnippet} textSnippet={textSnippet} />}
  </section>
)

export const Publication = ({
  publication,
  proof,
  proofLink,
  embedManifest,
  bodySlot,
  noticeSlot,
  historySlot,
}: {
  publication: PublicationType
  proof?: ProofType | null
  proofLink?: string
  embedManifest?: LibroEmbedManifestV1 | null
  /** Rendered in place of the body when access has to be decided per request. */
  bodySlot?: ReactNode
  /** Rendered above the text, for a superseded version. */
  noticeSlot?: ReactNode
  /** Rendered below the text: version history and owner actions. */
  historySlot?: ReactNode
}) => {
  const content = publication.publication_content.html
  const title = publication.publication_title.trim()
  const isLegacy = isLegacyPublication(publication)
  const verifyHref = !isLegacy ? proofLink : undefined
  const isAgentAuthored = isLibroAgentProof(proof) ||
    (isImportedProof(proof) && proof.manifest.registration.authorship_class === 'agent')
  const publicationKind = getPublicationKind(publication)
  const revisionNumber = isV2Publication(publication) ? publication.revision_number : 1
  const manifestId = embedManifest ? manifestElementId(embedManifest.registration.signal_hash) : null
  const embedSnippet = embedManifest ? buildLibroEmbedSnippet(embedManifest) : null
  const textSnippet = embedManifest ? buildLibroTextSnippet(embedManifest) : null
  const shareTextSnippet = embedManifest && isSimpleTextPublication(embedManifest.publication) ? textSnippet : null
  const presentationContent = embedManifest ? sanitizeLibroEmbedHtml(content) : content

  const isShort = publicationKind === 'short'

  const body = bodySlot || (isShort ? (
    <ShortProse html={content} />
  ) : embedManifest && manifestId ? (
    <div
      className={`libro-human-signed ${ARTICLE_PROSE_CLASS}`}
      data-libro-claim="human-signed"
      data-libro-manifest={manifestId}
      data-libro-signal-hash={embedManifest.registration.signal_hash}
      dangerouslySetInnerHTML={{ __html: presentationContent }}
    />
  ) : (
    <ArticleProse html={presentationContent} />
  ))

  return (
    <article>
      {noticeSlot}

      <header className="mb-8 border-b pb-6">
        {isShort ? (
          <h1 className="sr-only">Short by @{publication.author_handle_libro}</h1>
        ) : (
          <h1 className="spectral text-balance break-words text-display font-semibold text-foreground">{title}</h1>
        )}
        {publication.publication_subtitle && (
          <p className="spectral mt-3 text-pretty text-reading leading-snug text-muted-foreground">
            {publication.publication_subtitle}
          </p>
        )}
        <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-3 ${isShort ? '' : 'mt-6'}`}>
          <PublicationByline
            authorHandle={publication.author_handle_libro}
            publicationDate={publication.publication_date}
            revisionNumber={revisionNumber}
            label={authorshipLabel(isAgentAuthored)}
            verifyHref={verifyHref}
          />
          <ShareButtons textSnippet={shareTextSnippet} />
        </div>
        <Suspense fallback={null}>
          <FreshPublicationNotice className="mt-4" />
        </Suspense>
      </header>

      {isLegacy && <Notice className="mb-8">{LEGACY_VERIFICATION_UNAVAILABLE_MESSAGE}</Notice>}

      {body}

      {embedManifest && manifestId && (
        <script
          id={manifestId}
          type="application/libro+json"
          dangerouslySetInnerHTML={{ __html: serializeManifestForHtml(embedManifest) }}
        />
      )}

      {historySlot}

      <PublicationVerification
        isAgentAuthored={isAgentAuthored}
        verifyHref={verifyHref}
        embedSnippet={embedSnippet}
        textSnippet={textSnippet}
      />
    </article>
  )
}
