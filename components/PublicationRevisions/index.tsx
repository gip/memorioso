import { cache } from 'react'
import Link from 'next/link'
import { getAuthenticatedUser } from '@/lib/auth-user'
import { pool } from '@/lib/db'
import { getPublicationVersionStatus, getPublicationVersions, getPublicationRevision } from '@/lib/publication-revisions'
import { publicationPath } from '@/lib/publication-kind'
import { PublicationTimestamp } from '@/components/PublicationTimestamp'

type RevisionProps = { publicationId: string; handle: string }

// Shared by the notice above an article and the history below it, so one render checks once.
const loadRevisions = cache(async (publicationId: string, handle: string) => {
  let info
  let available = true
  try { info = await getPublicationVersionStatus(publicationId) }
  catch { available = false; info = await getPublicationRevision(publicationId) }
  if (!info) return null
  const versions = await getPublicationVersions(publicationId)
  const [user] = await Promise.all([getAuthenticatedUser()])
  const owner = user ? (await pool.query('SELECT id FROM authors WHERE handle = $1 AND "userId" = $2', [handle, user.id])).rows.length > 0 : false
  const current = versions.find(version => version.publicationId === publicationId)
  const latest = versions.find(version => version.publicationId === info.latestPublicationId)
  return { info, available, versions, owner, current, latest }
})

type Revisions = NonNullable<Awaited<ReturnType<typeof loadRevisions>>>

const NewerVersion = ({ latest }: Pick<Revisions, 'latest'>) => latest
  ? <p><Link className="font-medium text-blurple hover:underline" href={publicationPath(latest.publicationType, latest.publicationId)}>A newer version is available →</Link></p>
  : <p>A newer version is registered. Its publication is being finalized.</p>

const PublishNewVersion = ({ publicationId }: { publicationId: string }) => (
  <Link className="inline-block font-medium text-blurple hover:underline" href={`/d/new?revise=${publicationId}`}>Publish new version</Link>
)

const VersionList = ({ versions, publicationId }: Pick<Revisions, 'versions'> & { publicationId: string }) => (
  <details><summary className="cursor-pointer text-muted-foreground">Version history</summary><ol className="mt-2 space-y-1">{versions.map(version => <li key={version.publicationId}><Link className="text-blurple hover:underline" href={publicationPath(version.publicationType, version.publicationId)}>Version {version.revisionNumber}</Link> · <PublicationTimestamp date={version.publicationDate} style="short" />{version.publicationId === publicationId && ' · This version'}</li>)}</ol></details>
)

/** Above the text, and only when the reader is looking at a superseded version. */
export async function NewerVersionNotice({ publicationId, handle }: RevisionProps) {
  const revisions = await loadRevisions(publicationId, handle)
  if (!revisions || !revisions.available || revisions.info.isLatest) return null
  return <aside aria-label="Newer version" className="mb-7 rounded-lg border border-[rgba(82,0,255,0.2)] bg-[rgba(82,0,255,0.05)] px-4 py-3 text-sm">
    <NewerVersion latest={revisions.latest} />
  </aside>
}

/** Below the text: history and owner actions. An original with nothing to add renders nothing. */
export async function PublicationHistory({ publicationId, handle }: RevisionProps) {
  const revisions = await loadRevisions(publicationId, handle)
  if (!revisions) return null
  const { info, available, versions, owner } = revisions
  const canRevise = owner && available && info.isLatest
  if (available && info.revisionNumber === 1 && versions.length <= 1 && !canRevise) return null
  return <section aria-label="Publication versions" className="mt-10 space-y-2 border-t border-zinc-100 pt-5 text-sm">
    {info.revisionNumber > 1 && <p className="text-muted-foreground">Initially published <PublicationTimestamp date={info.initiallyPublishedAt} style="short" /></p>}
    {!available && <p className="text-muted-foreground">Latest version status is temporarily unavailable.</p>}
    {canRevise && <PublishNewVersion publicationId={publicationId} />}
    {versions.length > 1 && <VersionList versions={versions} publicationId={publicationId} />}
  </section>
}

export async function PublicationRevisions({ publicationId, handle }: RevisionProps) {
  const revisions = await loadRevisions(publicationId, handle)
  if (!revisions) return null
  const { info, available, versions, owner, current, latest } = revisions
  return <section aria-label="Publication versions" className="mb-5 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/60 p-4 text-sm">
    <p className="text-muted-foreground">Initially published <PublicationTimestamp date={info.initiallyPublishedAt} style="short" /> · Version {info.revisionNumber}</p>
    {info.revisionNumber > 1 && current && <p className="text-muted-foreground">Updated <PublicationTimestamp date={current.publicationDate} style="short" /></p>}
    {!available ? <p className="text-muted-foreground">Latest version status is temporarily unavailable.</p> : !info.isLatest && <NewerVersion latest={latest} />}
    {owner && available && info.isLatest && <PublishNewVersion publicationId={publicationId} />}
    {versions.length > 1 && <VersionList versions={versions} publicationId={publicationId} />}
  </section>
}
