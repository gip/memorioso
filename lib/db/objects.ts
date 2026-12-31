import { pool } from './index'
import { cache } from 'react'
import { Author, PublicationAccess, PublicationRecord, PublicationSignal, Proof, PublicationInfo } from '@/types'
import { extractReadableText } from '@libro/core'
import { buildGatedTeaser } from '@/lib/access/teaser'
import { isLegacyPublication } from '@/lib/publication-status'
import {
  publicationKindFromTitle,
  type PublicationFeedKind,
} from '@/lib/publication-kind'
import {
  getServiceAuthorCounts,
  getServicePublication,
  getServicePublicationBySignal,
  libroServiceReadsEnabled,
  listServicePublications,
  serviceRecordProof,
  serviceRecordToPublication,
  serviceSummaryToPublicationInfo,
} from '@/lib/libro-service/client'

export type { Author, PublicationRecord, Proof, PublicationInfo }

type PublicationRow = {
  signal: PublicationSignal
  version: string
}

/**
 * Feed rows carry an excerpt, not a body. Two of the publications in production are
 * ~280KB of embedded image data, so selecting whole `signal` payloads shipped half a
 * megabyte across the wire to build 240-character teasers. This caps what Postgres
 * sends at roughly 16x the teaser budget: measured against every stored publication,
 * 38 of 39 excerpts come out byte-identical to the untruncated ones, and the 39th is
 * an image-heavy article that loses 8 trailing characters from a field only shorts
 * ever render.
 */
export const FEED_EXCERPT_HTML_LIMIT = 4000

/**
 * The columns behind mapPublicationInfoRow. Kept as one fragment so the three feed
 * queries cannot drift apart, and so adding a field to PublicationInfo is one edit.
 */
const PUBLICATION_INFO_COLUMNS = `
         id,
         access,
         proof->>'proof_type' AS proof_type,
         version,
         "authorId"::text AS author_id_libro,
         signal->>'author_name_libro' AS author_name_libro,
         signal->>'publication_date' AS publication_date,
         signal->>'publication_title' AS publication_title,
         signal->>'publication_subtitle' AS publication_subtitle,
         LEFT(signal->'publication_content'->>'html', ${FEED_EXCERPT_HTML_LIMIT}) AS content_html`

type PublicationInfoRow = {
  id: string
  access: PublicationAccess
  proof_type: string | null
  version: string
  author_id_libro: string | null
  author_name_libro: string | null
  publication_date: string | null
  publication_title: string | null
  publication_subtitle: string | null
  content_html: string | null
}

export type PublicationAccessRecord = {
  access: PublicationAccess
  priceUsd: string | null
}

export type PublicationBySignalHash = {
  publicationId: string
  publication: PublicationRecord
}

export function mapPublicationRow(row: PublicationRow): PublicationRecord {
  return {
    ...row.signal,
    version: row.version,
  }
}

export function mapPublicationInfoRow(row: PublicationInfoRow): PublicationInfo {
  const access: PublicationAccess = row.access === 'gated' ? 'gated' : 'public'
  // Already capped at FEED_EXCERPT_HTML_LIMIT by the query; never the whole body.
  const html = row.content_html ?? ''

  return {
    id: row.id,
    author_id_libro: row.author_id_libro ?? '',
    publication_date: row.publication_date ?? '',
    author_name_libro: row.author_name_libro ?? '',
    publication_title: row.publication_title ?? '',
    publication_subtitle: row.publication_subtitle ?? '',
    // Feeds are public, so a gated body never leaves the server in full.
    publication_excerpt: access === 'gated'
      ? buildGatedTeaser(html)
      : extractReadableText(html),
    access,
    authorship_label: isLegacyPublication(row)
      ? 'Legacy signature'
      : row.proof_type === 'human_authorized_agent_signature'
        ? 'Human-authorized agent'
        : 'Signed by a human',
    publication_type: publicationKindFromTitle(row.publication_title),
  }
}

async function getLocalPolicy(publicationId: string): Promise<PublicationAccessRecord | null> {
  const result = await pool.query(
    'SELECT access, access_price_usd FROM publication_policies WHERE publication_id = $1',
    [publicationId],
  )
  if (!result.rows[0]) return null
  return {
    access: result.rows[0].access === 'gated' ? 'gated' : 'public',
    priceUsd: result.rows[0].access_price_usd === null ? null : String(result.rows[0].access_price_usd),
  }
}

async function mapServiceFeed(input: {
  authorId?: string
  limit: number
  offset: number
  type: PublicationFeedKind
}): Promise<PublicationInfo[]> {
  const summaries = await listServicePublications({
    authorId: input.authorId,
    limit: input.limit,
    offset: input.offset,
    kind: input.type,
  })
  if (summaries.length === 0) return []
  // If a webhook is still in transit, show only the newest version that
  // already has a local policy. Fetch those excerpts together, without bodies.
  const policies = await pool.query<{ requested: string; id: string; access: PublicationAccess }>(
    `SELECT requested.id::text AS requested, policy.publication_id::text AS id, policy.access
     FROM unnest($1::bigint[], $2::bigint[]) AS requested(id, root_id)
     CROSS JOIN LATERAL (
       SELECT publication_id, access FROM publication_policies
       WHERE publication_id = requested.id OR root_publication_id = requested.root_id
          OR (root_publication_id IS NULL AND publication_id = requested.root_id)
       ORDER BY (publication_id = requested.id) DESC, revision_number DESC LIMIT 1
     ) policy`,
    [summaries.map(item => item.id), summaries.map(item => item.revision?.rootPublicationId ?? item.id)],
  )
  const byId = new Map(policies.rows.map(row => [row.requested, row]))
  const fallbackIds = policies.rows.filter(row => row.requested !== row.id).map(row => row.id)
  const fallback = fallbackIds.length ? await listServicePublications({
    authorId: input.authorId, kind: input.type, offset: 0, limit: fallbackIds.length,
    includeVersions: true, publicationIds: fallbackIds,
  }) : []
  const previous = new Map(fallback.map(item => [item.id, item]))
  return summaries.flatMap(summary => {
    const policy = byId.get(summary.id)
    if (!policy) return []
    const visible = policy.id === summary.id ? summary : previous.get(policy.id)
    return visible ? [serviceSummaryToPublicationInfo(visible, policy.access)] : []
  })
}

export const getAuthor = cache(async (authorId: string): Promise<Author | null> => {
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT a.id, a.name, a.bio, a.handle, a."userId"
       FROM authors a
       WHERE a.id = $1`,
      [authorId]
    )

    return rows[0] || null
  } finally {
    client.release()
  }
})

export const getAuthorByHandle = cache(async (handle: string): Promise<Author | null> => {
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT a.id, a.name, a.bio, a.handle, a."userId"
       FROM authors a
       WHERE a.handle = $1`,
      [handle]
    )

    return rows[0] || null
  } finally {
    client.release()
  }
})

export const getAuthors = cache(async (userId: string): Promise<Author[]> => {
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT a.id, a.name, a.bio 
       FROM authors a
       INNER JOIN users u ON u.id = a."userId"
       WHERE u.name = $1`,
      [userId]
    )

    return rows
  } finally {
    client.release()
  }
})

export const getProjectedPublication = cache(async (publicationId: string) => {
  if (!await getLocalPolicy(publicationId)) return null
  return getServicePublication(publicationId)
})

export const getPublication = cache(async (publicationId: string): Promise<PublicationRecord | null> => {
  if (libroServiceReadsEnabled()) {
    const record = await getProjectedPublication(publicationId)
    return record ? serviceRecordToPublication(record) : null
  }
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      'SELECT signal, version FROM publications WHERE id = $1',
      [publicationId]
    )

    if (rows.length === 0) {
      return null
    }

    return mapPublicationRow(rows[0])
  } finally {
    client.release()
  }
})

export const getPublicationBySignalHash = cache(async (
  signalHash: string
): Promise<PublicationBySignalHash | null> => {
  if (libroServiceReadsEnabled()) {
    const policy = await pool.query(
      'SELECT publication_id::text FROM publication_policies WHERE LOWER(signal_hash) = LOWER($1)',
      [signalHash],
    )
    if (!policy.rows[0]) return null
    const record = await getServicePublicationBySignal(signalHash)
    return record ? { publicationId: record.id, publication: serviceRecordToPublication(record) } : null
  }
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT id, signal, version
       FROM publications
       WHERE LOWER(proof->>'signal_hash') = $1
          OR LOWER(proof->'agent_document_signature'->>'document_signal_hash') = $1
       LIMIT 1`,
      [signalHash]
    )

    if (rows.length === 0) {
      return null
    }

    return {
      publicationId: String(rows[0].id),
      publication: mapPublicationRow(rows[0]),
    }
  } finally {
    client.release()
  }
})

export const getProof = cache(async (publicationId: string): Promise<Proof | null> => {
  if (libroServiceReadsEnabled()) {
    const record = await getProjectedPublication(publicationId)
    return record ? serviceRecordProof(record) : null
  }
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      'SELECT proof FROM publications WHERE id = $1',
      [publicationId]
    )

    if (rows.length === 0) {
      return null
    }

    return rows[0].proof
  } finally {
    client.release()
  }
})

export const getPublicationAccess = cache(async (
  publicationId: string
): Promise<PublicationAccessRecord | null> => {
  if (libroServiceReadsEnabled()) return getLocalPolicy(publicationId)
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      'SELECT access, access_price_usd FROM publications WHERE id = $1',
      [publicationId]
    )

    if (rows.length === 0) {
      return null
    }

    return {
      access: rows[0].access === 'gated' ? 'gated' : 'public',
      priceUsd: rows[0].access_price_usd === null || rows[0].access_price_usd === undefined
        ? null
        : String(rows[0].access_price_usd),
    }
  } finally {
    client.release()
  }
})

export const getPublicationsByAuthor = cache(async (
  authorId: string,
  limit: number = 20,
  offset: number = 0,
  type: PublicationFeedKind = 'article'
): Promise<PublicationInfo[]> => {
  if (libroServiceReadsEnabled()) return mapServiceFeed({ authorId, limit, offset, type })
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT ${PUBLICATION_INFO_COLUMNS}
       FROM publications
       WHERE NOT EXISTS (SELECT 1 FROM publications successor WHERE successor.previous_publication_id = publications.id) AND "authorId" = $1
         AND ($4 = 'all'
           OR ($4 = 'article' AND NULLIF(BTRIM(signal->>'publication_title'), '') IS NOT NULL)
           OR ($4 = 'short' AND NULLIF(BTRIM(signal->>'publication_title'), '') IS NULL))
       ORDER BY date DESC
       LIMIT $2 OFFSET $3`,
      [authorId, limit, offset, type]
    )

    return rows.map(mapPublicationInfoRow)
  } finally {
    client.release()
  }
})

export type AuthorPublicationCounts = { article: number; short: number }

export const getAuthorPublicationCounts = cache(async (authorId: string): Promise<AuthorPublicationCounts> => {
  if (libroServiceReadsEnabled()) return getServiceAuthorCounts(authorId)
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT
         COUNT(*) FILTER (WHERE NULLIF(BTRIM(signal->>'publication_title'), '') IS NOT NULL) AS article,
         COUNT(*) FILTER (WHERE NULLIF(BTRIM(signal->>'publication_title'), '') IS NULL) AS short
       FROM publications
       WHERE NOT EXISTS (SELECT 1 FROM publications successor WHERE successor.previous_publication_id = publications.id) AND "authorId" = $1`,
      [authorId]
    )

    return {
      article: Number(rows[0]?.article ?? 0),
      short: Number(rows[0]?.short ?? 0),
    }
  } finally {
    client.release()
  }
})

export const getLatestPublications = cache(async (
  limit: number = 20,
  offset: number = 0,
  type: PublicationFeedKind = 'article'
): Promise<PublicationInfo[]> => {
  if (libroServiceReadsEnabled()) return mapServiceFeed({ limit, offset, type })
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT ${PUBLICATION_INFO_COLUMNS}
       FROM publications
       WHERE NOT EXISTS (SELECT 1 FROM publications successor WHERE successor.previous_publication_id = publications.id)
         AND ($3 = 'all'
          OR ($3 = 'article' AND NULLIF(BTRIM(signal->>'publication_title'), '') IS NOT NULL)
          OR ($3 = 'short' AND NULLIF(BTRIM(signal->>'publication_title'), '') IS NULL))
       ORDER BY date DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset, type]
    )

    return rows.map(mapPublicationInfoRow)
  } finally {
    client.release()
  }
})

export const getPublicationsByUser = async (
  userId: number,
  limit: number = 5,
  offset: number = 0
): Promise<PublicationInfo[]> => {
  if (libroServiceReadsEnabled()) {
    const author = await pool.query('SELECT id::text FROM authors WHERE "userId" = $1', [userId])
    if (!author.rows[0]) return []
    return mapServiceFeed({ authorId: author.rows[0].id, limit, offset, type: 'all' })
  }
  const client = await pool.connect()
  try {
    const { rows } = await client.query(
      `SELECT ${PUBLICATION_INFO_COLUMNS}
       FROM publications
       WHERE "userId" = $1 AND NOT EXISTS (SELECT 1 FROM publications successor WHERE successor.previous_publication_id = publications.id)
       ORDER BY date DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    )

    return rows.map(mapPublicationInfoRow)
  } finally {
    client.release()
  }
}
