import { revalidateTag } from 'next/cache'
import { pool } from '@/lib/db'
import {
  authorPublicationCountsCacheTag,
  latestPublicationsCacheTag,
  publicationCacheTag,
  publicationHashCacheTag,
} from '@/lib/db/publication-cache'

export type LibroEvent = {
  id: string
  type: 'publication.finalized' | 'author.updated'
  occurredAt: string
  destinationClientId?: string
  originClientId: string | null
  aggregateId: string
  data: Record<string, unknown>
}

function stringField(value: unknown, name: string): string {
  if (typeof value !== 'string' || !value) throw new Error(`${name} is required`)
  return value
}

// Polling replays the original outbox event, including its deduplication key.
export async function projectLibroEvent(event: LibroEvent) {
  const client = await pool.connect()
  let publicationId: string | null = null
  let signalHash: string | null = null
  let authorId: string | null = null
  let familyIds: string[] = []
  try {
    await client.query('BEGIN')
    const inserted = await client.query(
      `INSERT INTO processed_libro_events (event_id, event_type, occurred_at)
       VALUES ($1, $2, $3) ON CONFLICT (event_id) DO NOTHING RETURNING event_id`,
      [event.id, event.type, event.occurredAt],
    )
    if (!inserted.rows[0]) {
      await client.query('COMMIT')
      return { received: true, duplicate: true }
    }

    if (event.type === 'publication.finalized') {
      const expectedOrigin = process.env.LIBRO_OAUTH_CLIENT_ID
      const revision = event.data.revision as { rootPublicationId?: string; previousPublicationId?: string | null; initiallyPublishedAt?: string; revisionNumber?: number } | undefined
      if (!expectedOrigin) throw new Error('Missing Libro client configuration')
      if ((event.destinationClientId && event.destinationClientId !== expectedOrigin) ||
          (event.originClientId !== expectedOrigin && !revision?.previousPublicationId)) {
        await client.query('COMMIT')
        return { received: true, ignored: true }
      }
      publicationId = stringField(event.data.publicationId, 'publicationId')
      signalHash = stringField(event.data.signalHash, 'signalHash').toLowerCase()
      const clientReference = typeof event.data.clientReference === 'string' ? event.data.clientReference : null
      const pending = event.originClientId === expectedOrigin && clientReference ? await client.query(
        `SELECT * FROM pending_libro_publications WHERE client_reference = $1 FOR UPDATE`,
        [clientReference],
      ) : { rows: [] }
      const previousPolicy = revision?.previousPublicationId ? (await client.query('SELECT * FROM publication_policies WHERE publication_id = $1 FOR UPDATE', [revision.previousPublicationId])).rows[0] : null
      if (revision?.previousPublicationId && !previousPolicy) throw new Error('Previous local publication policy has not been acknowledged')
      if (previousPolicy && (
        String(previousPolicy.root_publication_id || previousPolicy.publication_id) !== revision?.rootPublicationId ||
        previousPolicy.authorId !== event.data.authorId ||
        !Number.isInteger(revision?.revisionNumber) ||
        revision?.revisionNumber !== previousPolicy.revision_number + 1
      )) throw new Error('Revision does not match local family ownership')
      if (pending.rows[0]) {
        if (String(pending.rows[0].previous_publication_id || '') !== String(revision?.previousPublicationId || '')) throw new Error('Revision does not match the pending draft predecessor')
        authorId = pending.rows[0].authorId
        if (event.data.authorId !== authorId) throw new Error('Publication author does not match pending ownership')
        if (pending.rows[0].signal_hash.toLowerCase() !== signalHash) throw new Error('Publication signal does not match pending link')
      } else if (previousPolicy) {
        authorId = previousPolicy.authorId
      } else if (event.data.authorshipClass === 'agent') {
        authorId = stringField(event.data.authorId, 'authorId')
        const projected = await client.query(
          `SELECT id FROM authors WHERE id = $1 AND libro_service_managed = TRUE FOR UPDATE`,
          [authorId],
        )
        if (!projected.rows[0]) throw new Error('Agent publication author is not in the local projection')
      } else {
        throw new Error('Pending publication link was not found')
      }
      await client.query(
        `INSERT INTO publication_policies
          (publication_id, signal_hash, "authorId", origin_client_id, access, access_price_usd)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (publication_id) DO UPDATE SET
           signal_hash = EXCLUDED.signal_hash, "authorId" = EXCLUDED."authorId",
           origin_client_id = EXCLUDED.origin_client_id, access = EXCLUDED.access,
           access_price_usd = EXCLUDED.access_price_usd, modified_at = CURRENT_TIMESTAMP`,
        [publicationId, signalHash, authorId, event.originClientId,
          pending.rows[0] ? pending.rows[0].access : previousPolicy?.access || 'public', pending.rows[0] ? pending.rows[0].access_price_usd : previousPolicy?.access_price_usd || null],
      )
      await client.query(
        `UPDATE publication_policies SET root_publication_id = $2, previous_publication_id = $3,
           initially_published_at = $4, revision_number = $5 WHERE publication_id = $1`,
        [publicationId, revision?.rootPublicationId || publicationId, revision?.previousPublicationId || null,
          revision?.initiallyPublishedAt || null, revision?.revisionNumber || 1],
      )
      familyIds = (await client.query('SELECT publication_id::text AS id FROM publication_policies WHERE COALESCE(root_publication_id,publication_id) = $1', [revision?.rootPublicationId || publicationId])).rows.map(row => row.id)
      if (pending.rows[0]) {
        await client.query(
          `INSERT INTO draft_publication_acknowledgements
            ("draftId", publication_id, signal_hash, service_event_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT ("draftId") DO UPDATE SET
             publication_id = EXCLUDED.publication_id, signal_hash = EXCLUDED.signal_hash,
             service_event_id = EXCLUDED.service_event_id, acknowledged_at = CURRENT_TIMESTAMP`,
          [pending.rows[0].draftId, publicationId, signalHash, event.id],
        )
        await client.query(
          `UPDATE pending_libro_publications SET acknowledged_at = CURRENT_TIMESTAMP
           WHERE service_challenge_id = $1`,
          [pending.rows[0].service_challenge_id],
        )
        const link = pending.rows[0]
        await client.query(
          `UPDATE drafts SET status = 'published', modified_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND "userId" = $2 AND status = 'editing'
             AND (edit_version = $3 OR ($3 IS NULL AND modified_at <= $4))`,
          [link.draftId, link.userId, link.draft_version, link.created_at],
        )
        // Later edits still belong to this draft and now follow the published snapshot.
        await client.query(
          `UPDATE drafts SET previous_publication_id = $1
           WHERE id = $2 AND "userId" = $3 AND "authorId" = $4 AND status = 'editing'
             AND edit_version > $5 AND previous_publication_id IS NOT DISTINCT FROM $6::bigint`,
          [publicationId, link.draftId, link.userId, link.authorId, link.draft_version, link.previous_publication_id],
        )
      }
    } else {
      const identityId = stringField(event.data.identityId, 'identityId')
      const serviceAuthorId = stringField(event.data.authorId, 'authorId')
      const handle = stringField(event.data.handle, 'handle')
      const name = stringField(event.data.name, 'name')
      const existing = await client.query(
        `SELECT a.id FROM users u JOIN authors a ON a."userId" = u.id
         WHERE u.libro_identity_id = $1 FOR UPDATE OF u, a`,
        [identityId],
      )
      if (existing.rows[0]) {
        authorId = existing.rows[0].id
        if (authorId !== serviceAuthorId) throw new Error('Libro author UUID does not match the local projection')
        const projected = await client.query(`SELECT handle FROM authors WHERE id = $1`, [authorId])
        if (projected.rows[0]?.handle !== handle) {
          throw new Error('Libro handle drift requires explicit projection reconciliation')
        }
        await client.query(
          `UPDATE authors SET name = $2, bio = $3,
             libro_service_managed = TRUE, modified_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [authorId, name, typeof event.data.bio === 'string' ? event.data.bio : null],
        )
        await client.query(`UPDATE users SET name = $2, modified_at = CURRENT_TIMESTAMP WHERE libro_identity_id = $1`, [identityId, name])
      }
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }

  if (publicationId && signalHash && authorId) {
    for (const id of new Set([...familyIds, publicationId])) revalidateTag(publicationCacheTag(id), { expire: 0 })
    revalidateTag(publicationHashCacheTag(signalHash), { expire: 0 })
    revalidateTag(authorPublicationCountsCacheTag(authorId), { expire: 0 })
    revalidateTag(latestPublicationsCacheTag, { expire: 0 })
  } else if (authorId) {
    revalidateTag(authorPublicationCountsCacheTag(authorId), { expire: 0 })
  }
  return { received: true }
}

export async function reconcilePublicationStatus(
  row: { signal_hash: string; authorId: string; client_reference: string },
  status: Awaited<ReturnType<typeof import('./client').getServiceHumanPublicationStatus>>,
) {
  const event = status.event
  if (!event || event.type !== 'publication.finalized' || !status.publicationId ||
      event.originClientId !== process.env.LIBRO_OAUTH_CLIENT_ID ||
      event.data.clientReference !== row.client_reference || event.data.authorId !== row.authorId ||
      event.data.publicationId !== status.publicationId || event.aggregateId !== status.publicationId ||
      status.signalHash.toLowerCase() !== row.signal_hash.toLowerCase() ||
      event.data.signalHash !== status.signalHash) {
    throw new Error('Publication status does not match the pending operation')
  }
  await projectLibroEvent(event)
}
