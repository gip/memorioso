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
import { RightPanePortal } from '@/components/SiteChrome/RightPanePortal'
import {
  extractReadableText,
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
  sanitizeShortPublicationHtml,
} from '@/lib/libro/embed'
import { CopyEmbedButton } from './CopyEmbedButton'
import { ShareButtons } from './ShareButtons'
import { FreshPublicationNotice } from './FreshPublicationNotice'
import { getPublicationKind } from '@/lib/publication-kind'
import { ArticleProse, ShortProse } from './prose'
import { ARTICLE_PROSE_CLASS, READING_MEASURE_CLASS, SHORT_PROSE_CLASS } from './prose-class'
import { Suspense, type ReactNode } from 'react'

type Authorship = 'human' | 'agent' | 'legacy'

const AUTHORSHIP_LABEL: Record<Authorship, string> = {
  human: 'Signed by a human',
  agent: 'Human-authorized agent',
  // Its proof can no longer be checked, so it must not wear the live seal.
  legacy: 'Legacy signature',
}

const AuthorshipMark = ({
  authorship,
  size,
  sealId,
}: {
  authorship: Authorship
  size: number
  sealId: string
}) => authorship === 'legacy' ? (
  <div
    aria-label="Legacy signature"
    className="flex shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/40"
    role="img"
    style={{ width: size, height: size }}
  >
    <MemMark size={size * 0.46} className="text-muted-foreground/60" />
  </div>
) : authorship === 'agent' ? (
  <div
    aria-label="Human-authorized agent publication"
    className="flex shrink-0 items-center justify-center rounded-full border border-blurple/20 bg-[radial-gradient(circle_at_center,rgb(var(--blurple)/0.08),transparent_68%)]"
    role="img"
    style={{ width: size, height: size }}
  >
    <MemMark size={size * 0.46} />
  </div>
) : (
  <HumanSeal id={sealId} size={size} />
)

const PublicationByline = ({
  authorHref,
  authorHandle,
  publicationDate,
  revisionNumber,
  className = '',
}: {
  authorHref: string
  authorHandle: string
  publicationDate: Date | string | number
  revisionNumber: number
  className?: string
}) => (
  <p className={`text-xs leading-relaxed text-muted-foreground ${className}`}>
    <span>By </span>
    <Link href={authorHref} className="font-medium text-blurple hover:underline">
      @{authorHandle}
    </Link>
    <span>{revisionNumber > 1 ? ' · Updated ' : ' on '}</span>
    <PublicationTimestamp date={publicationDate} style="date" />
    {revisionNumber > 1 && <span> · Version {revisionNumber}</span>}
  </p>
)

// Stands in for the verification card under the title wherever the right pane is hidden.
const AuthorshipBadge = ({
  authorship,
  verifyHref,
}: {
  authorship: Authorship
  verifyHref?: string
}) => {
  const className = `inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-xs font-medium ${
    authorship === 'legacy' ? 'bg-muted text-muted-foreground' : 'bg-blurple/5 text-blurple'}`
  const content = <><MemMark size={16} className="" />{AUTHORSHIP_LABEL[authorship]}</>
  return verifyHref
    ? <Link href={verifyHref} prefetch={true} className={`${className} transition-colors hover:bg-blurple/10`}>{content}</Link>
    : <span className={className}>{content}</span>
}

const PublicationVerification = ({
  authorship,
  verifyHref,
  embedSnippet,
  textSnippet,
  shareTextSnippet,
  compact = false,
  atEnd = false,
}: {
  authorship: Authorship
  verifyHref?: string
  embedSnippet: string | null
  textSnippet: string | null
  shareTextSnippet: string | null
  compact?: boolean
  /** The compact card follows the text instead of leading it. */
  atEnd?: boolean
}) => compact ? (
  <section
    aria-label="Publication verification"
    className={`${atEnd ? 'mt-10' : 'mb-7'} publication-verification rounded-xl border border-border bg-muted/50 p-3 sm:p-4 xl:hidden`}
  >
    <div className="flex items-center gap-3.5">
      <AuthorshipMark authorship={authorship} sealId="publication-seal-mobile" size={72} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{AUTHORSHIP_LABEL[authorship]}</p>
        {!atEnd && (
          <Suspense fallback={null}>
            <FreshPublicationNotice className="mt-0.5 text-xs text-muted-foreground" />
          </Suspense>
        )}
        {verifyHref && (
          <Link
            href={verifyHref}
            prefetch={true}
            className="mt-1.5 inline-block text-xs font-medium text-blurple hover:underline"
          >
            View verification
          </Link>
        )}
        <ShareButtons textSnippet={shareTextSnippet} className="mt-2.5" />
      </div>
    </div>
    {embedSnippet && textSnippet && (
      <div className="mt-3 hidden border-t border-border pt-2 sm:block">
        <CopyEmbedButton snippet={embedSnippet} textSnippet={textSnippet} />
      </div>
    )}
  </section>
) : (
  <aside
    aria-label="Publication verification"
    className="publication-verification flex w-full max-w-[14rem] flex-col items-center py-8 text-center"
  >
    <AuthorshipMark authorship={authorship} sealId="publication-seal-desktop" size={112} />
    <p className="mt-4 text-sm font-semibold text-foreground">
      {AUTHORSHIP_LABEL[authorship]}
    </p>
    <ShareButtons textSnippet={shareTextSnippet} className="mt-3 justify-center" />
    <Suspense fallback={null}>
      <FreshPublicationNotice className="mt-1 text-xs leading-relaxed text-muted-foreground" />
    </Suspense>
    {verifyHref && (
      <Link
        href={verifyHref}
        prefetch={true}
        className="mt-2 text-xs font-medium leading-relaxed text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-blurple"
      >
        View independent verification
      </Link>
    )}
    {embedSnippet && textSnippet && (
      <div className="mt-6 w-full border-t border-border pt-4 text-left">
        <p className="mb-1 px-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Cite this publication
        </p>
        <CopyEmbedButton snippet={embedSnippet} textSnippet={textSnippet} vertical />
      </div>
    )}
  </aside>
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
  const titleOrExcerpt = title || extractReadableText(content)
  const isLegacy = isLegacyPublication(publication)
  const verifyHref = !isLegacy ? proofLink : undefined
  const isAgentAuthored = isLibroAgentProof(proof) ||
    (isImportedProof(proof) && proof.manifest.registration.authorship_class === 'agent')
  const authorship: Authorship = isLegacy ? 'legacy' : isAgentAuthored ? 'agent' : 'human'
  const authorHref = `/@${publication.author_handle_libro}`
  const isShort = getPublicationKind(publication) === 'short'
  const revisionNumber = isV2Publication(publication) ? publication.revision_number : 1
  const manifestId = embedManifest ? manifestElementId(embedManifest.registration.signal_hash) : null
  const embedSnippet = embedManifest ? buildLibroEmbedSnippet(embedManifest) : null
  const textSnippet = embedManifest ? buildLibroTextSnippet(embedManifest) : null
  const shareTextSnippet = embedManifest && isSimpleTextPublication(embedManifest.publication) ? textSnippet : null
  const Prose = isShort ? ShortProse : ArticleProse

  const publicationBody = bodySlot || (embedManifest && manifestId ? (
    <div
      className={`libro-${embedManifest.claim} ${isShort ? SHORT_PROSE_CLASS : ARTICLE_PROSE_CLASS}`}
      data-libro-claim={embedManifest.claim}
      data-libro-manifest={manifestId}
      data-libro-signal-hash={embedManifest.registration.signal_hash}
      dangerouslySetInnerHTML={{ __html: isShort ? sanitizeShortPublicationHtml(content) : sanitizeLibroEmbedHtml(content) }}
    />
  ) : (
    <Prose html={content} />
  ))

  if (isShort) {
    return (
      <>
        <RightPanePortal>
          <PublicationVerification
            authorship={authorship}
            verifyHref={verifyHref}
            embedSnippet={embedSnippet}
            textSnippet={textSnippet}
            shareTextSnippet={shareTextSnippet}
          />
        </RightPanePortal>

        <article className="pb-16 pt-5 sm:pb-20 sm:pt-10 xl:pt-16">
          {noticeSlot}
          <PublicationVerification
            authorship={authorship}
            verifyHref={verifyHref}
            embedSnippet={embedSnippet}
            textSnippet={textSnippet}
            shareTextSnippet={shareTextSnippet}
            compact
          />
          {publicationBody}
          <div className="mt-8 border-t border-border pt-5">
            <PublicationByline
              authorHref={authorHref}
              authorHandle={publication.author_handle_libro}
              publicationDate={publication.publication_date}
              revisionNumber={revisionNumber}
            />
          </div>
          {isLegacy && (
            <div className="mt-8 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
              {LEGACY_VERIFICATION_UNAVAILABLE_MESSAGE}
            </div>
          )}
          {embedManifest && manifestId && (
            <script
              id={manifestId}
              type="application/libro+json"
              dangerouslySetInnerHTML={{ __html: serializeManifestForHtml(embedManifest) }}
            />
          )}
          <div className="mt-10 flex justify-center"><MemMark size={26} /></div>
          {historySlot}
        </article>
      </>
    )
  }

  return (
    <>
      <RightPanePortal>
        <PublicationVerification
          authorship={authorship}
          verifyHref={verifyHref}
          embedSnippet={embedSnippet}
          textSnippet={textSnippet}
          shareTextSnippet={shareTextSnippet}
        />
      </RightPanePortal>

      <article className="pb-16 pt-5 sm:pb-20 sm:pt-8 xl:pt-12">
        {noticeSlot}

        <header className="text-center">
          <h1 className={title
            ? 'spectral mx-auto text-balance break-words text-display font-semibold text-foreground'
            : 'mx-auto line-clamp-2 text-[17px] font-normal leading-relaxed text-foreground'
          }>
            {titleOrExcerpt}
          </h1>
          {publication.publication_subtitle && (
            <p className="spectral mx-auto mt-3 text-pretty text-[19px] leading-snug text-muted-foreground sm:text-[21px]">
              {publication.publication_subtitle}
            </p>
          )}

          <PublicationByline
            authorHref={authorHref}
            authorHandle={publication.author_handle_libro}
            publicationDate={publication.publication_date}
            revisionNumber={revisionNumber}
            className="mt-6 text-center"
          />
          <div className="mt-4 flex justify-center xl:hidden">
            <AuthorshipBadge authorship={authorship} verifyHref={verifyHref} />
          </div>
          <Suspense fallback={null}>
            <FreshPublicationNotice className="mt-3 text-xs text-muted-foreground xl:hidden" />
          </Suspense>
        </header>

        <div className={READING_MEASURE_CLASS}>
          {isLegacy && (
            <div className="mt-8 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
              {LEGACY_VERIFICATION_UNAVAILABLE_MESSAGE}
            </div>
          )}

          <div className="my-7 h-px bg-border sm:my-9" />

          <div>
            {publicationBody}
          </div>

          {embedManifest && manifestId && (
            <script
              id={manifestId}
              type="application/libro+json"
              dangerouslySetInnerHTML={{ __html: serializeManifestForHtml(embedManifest) }}
            />
          )}

          <div className="mt-10 flex justify-center">
            <MemMark size={26} />
          </div>

          {historySlot}

          <PublicationVerification
            authorship={authorship}
            verifyHref={verifyHref}
            embedSnippet={embedSnippet}
            textSnippet={textSnippet}
            shareTextSnippet={shareTextSnippet}
            compact
            atEnd
          />
        </div>
      </article>
    </>
  )
}
