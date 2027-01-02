import { requireV2Registry } from '@libro/core'
import { ensureLocalHandleClaim } from '@/lib/libro/handle-claim'
import { randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import {
  cleanupExpiredExtensionData,
  enforceExtensionSignatureRateLimit,
  ExtensionRateLimitError,
  getExtensionSession,
} from '@/lib/extension-auth'
import {
  inlineTextToHtml,
  MAX_INLINE_TEXT_LENGTH,
  normalizeInlineSigningText,
} from '@/lib/libro/inline'
import { createLibroPublicationV3, canonicalPublicationSignal, hashPublicationSignal } from '@/lib/world-id/publication'
import { createRpContext, getWorldIdServerConfig } from '@/lib/world-id/server'
import { WORLD_ID_ALLOWED_CREDENTIALS, WORLD_ID_CREDENTIAL_POLICY } from '@/lib/world-id/constants'
import { getLibroServerConfig } from '@/lib/libro/config'
import { getMemoriosoAuthorNamespace, getMemoriosoAuthorReference } from '@/lib/libro/author-reference'
import { normalizedUnicodeLength } from '@libro/core'
import { createServiceHumanPublication } from '@/lib/libro-service/client'

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await getExtensionSession(request)
  if (!session) {
    return NextResponse.json({ success: false, message: 'Extension authentication required' }, { status: 401 })
  }

  try {
    await cleanupExpiredExtensionData()
    await enforceExtensionSignatureRateLimit(session.user.id)
  } catch (error) {
    if (error instanceof ExtensionRateLimitError) {
      return NextResponse.json({ success: false, message: error.message }, {
        status: 429,
        headers: { 'Retry-After': '600' },
      })
    }
    return NextResponse.json({
      success: false,
      message: 'Extension abuse controls are unavailable',
    }, { status: 500 })
  }

  const body = await request.json().catch(() => null) as { text?: unknown } | null
  const normalizedText = typeof body?.text === 'string' ? normalizeInlineSigningText(body.text) : ''
  if (!normalizedText) {
    return NextResponse.json({ success: false, message: 'Text is required' }, { status: 400 })
  }
  if (normalizedUnicodeLength(normalizedText) > MAX_INLINE_TEXT_LENGTH) {
    return NextResponse.json({
      success: false,
      message: `Inline signatures are limited to ${MAX_INLINE_TEXT_LENGTH.toLocaleString()} characters`,
    }, { status: 400 })
  }

  try {
    requireV2Registry()
  } catch (error) {
    return NextResponse.json({
      success: false, code: 'REGISTRY_UNAVAILABLE',
      message: error instanceof Error ? error.message : 'Libro registry configuration is invalid',
    }, { status: 503 })
  }
  const serviceWrites = process.env.LIBRO_SERVICE_WRITES_ENABLED === '1'
  let worldIdConfig: ReturnType<typeof getWorldIdServerConfig> | undefined
  try {
    getMemoriosoAuthorNamespace()
    if (!serviceWrites) {
      worldIdConfig = getWorldIdServerConfig()
      getLibroServerConfig()
    }
  } catch (error) {
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'World ID or Libro configuration is invalid',
    }, { status: 500 })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const authorResult = await client.query(
      `SELECT a.id, a.name, a.handle, a.bio,
              u.world_id_session_id, u.world_id_session_commitment
       FROM authors a
       INNER JOIN users u ON u.id = a."userId"
       WHERE a."userId" = $1
         AND a.handle = u.handle
       ORDER BY a.created_at ASC
       LIMIT 1
       FOR SHARE OF a`,
      [session.user.id]
    )
    if (authorResult.rows.length === 0) {
      await client.query('ROLLBACK')
      return NextResponse.json({
        success: false,
        message: 'This Memorioso account has no author',
      }, { status: 409 })
    }

    const author = authorResult.rows[0]
    const content = { html: inlineTextToHtml(body?.text as string) }
    const draftResult = await client.query(
      `INSERT INTO drafts ("userId", status, publication_type, title, subtitle, content, history, "authorId")
       VALUES ($1, 'editing', 'short', '', '', $2, $3, $4)
       RETURNING id`,
      [session.user.id, content, { source: 'chrome_extension' }, author.id]
    )
    const draftId = draftResult.rows[0].id as string
    const challengeId = randomUUID()
    const publicationDate = new Date().toISOString()
    const publication = createLibroPublicationV3({
      author: {
        id: author.id,
        name: author.name,
        handle: author.handle,
        bio: author.bio || '',
      },
      title: '',
      subtitle: '',
      content,
      publicationDate,
      authorReference: getMemoriosoAuthorReference(author.id),
    })
    const signalText = canonicalPublicationSignal(publication)
    const signalHash = hashPublicationSignal(signalText)

    if (serviceWrites) {
      const clientReference = `memorioso-extension:${draftId}:${signalHash.toLowerCase()}`
      const challenge = await createServiceHumanPublication({
        userId: session.user.id,
        publication,
        clientReference,
      })
      await client.query(
        `INSERT INTO pending_libro_publications
          (service_challenge_id, client_reference, "userId", "authorId", "draftId", signal_hash, access, draft_version)
         VALUES ($1,$2,$3,$4,$5,$6,'public',0)
         ON CONFLICT (service_challenge_id) DO UPDATE SET signal_hash = EXCLUDED.signal_hash`,
        [challenge.challengeId, clientReference, session.user.id, author.id, draftId, challenge.signalHash.toLowerCase()],
      )
      await client.query('COMMIT')
      return NextResponse.json({
        success: true,
        signingId: draftId,
        draftId,
        challengeId: challenge.challengeId,
        normalizedText,
        author: { id: author.id, name: author.name, handle: author.handle },
        signalText,
        signalHash: challenge.signalHash,
        externalSigningUrl: challenge.signingUrl,
      }, { headers: { 'Cache-Control': 'no-store' } })
    }

    const claim = await ensureLocalHandleClaim({ ...session.user, handle: author.handle }, client)
    if (claim) {
      await client.query('COMMIT')
      return NextResponse.json({ success: true, signingId: draftId, draftId, challengeId,
        externalSigningUrl: `${new URL(request.url).origin}/d/${draftId}?sign=1` }, { headers: { 'Cache-Control': 'no-store' } })
    }
    const rpContext = createRpContext(worldIdConfig!)

    await client.query(
      `INSERT INTO world_id_publish_challenges
        (id, "userId", "draftId", nonce, session_commitment, signal_text, signal_hash, publication, protocol_version, registry_address, expires_at, draft_version, draft_access)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'libro-v2', $10, to_timestamp($9), 0, 'public')`,
      [
        challengeId,
        session.user.id,
        draftId,
        rpContext.nonce,
        author.world_id_session_commitment,
        signalText,
        signalHash,
        publication,
        rpContext.expires_at,
        publication.publication_registry,
      ]
    )
    await client.query('COMMIT')

    return NextResponse.json({
      success: true,
      signingId: draftId,
      draftId,
      challengeId,
      normalizedText,
      author: { id: author.id, name: author.name, handle: author.handle },
      appId: worldIdConfig!.appId,
      environment: worldIdConfig!.environment,
      rpContext,
      existingSessionId: author.world_id_session_id,
      signalText,
      signalHash,
      credentialPolicy: WORLD_ID_CREDENTIAL_POLICY,
      allowedCredentials: WORLD_ID_ALLOWED_CREDENTIALS,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    await client.query('ROLLBACK')
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to create inline signing request',
    }, { status: 500 })
  } finally {
    client.release()
  }
}
