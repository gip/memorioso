import { reconcilePublicationStatus } from '@/lib/libro-service/project-event'
import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth-user'
import { retiredLibroWriterResponse } from '@/lib/libro-service/cutover'
import { pool } from '@/lib/db'
import { getServiceHumanPublicationStatus } from '@/lib/libro-service/client'

export async function GET(request: NextRequest, context: { params: Promise<{ draftId: string }> }): Promise<NextResponse> {
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ success: false, message: 'Authentication required' }, { status: 401 })
  const { draftId } = await context.params
  const challengeId = request.nextUrl.searchParams.get('challengeId')
  const pending = await pool.query(
    `SELECT p.*, d.publication_type, policy.publication_id::text AS local_publication_id
     FROM pending_libro_publications p
     JOIN drafts d ON d.id = p."draftId"
     LEFT JOIN publication_policies policy
       ON policy.signal_hash = LOWER(p.signal_hash) AND policy."authorId" = p."authorId"
       AND policy.origin_client_id = $3 AND p.acknowledged_at IS NOT NULL
     WHERE p."draftId" = $1 AND p."userId" = $2 AND d."userId" = $2
     AND ($4::text IS NULL OR p.service_challenge_id::text = $4)
     ORDER BY p.created_at DESC LIMIT 1`,
    [draftId, user.id, process.env.LIBRO_OAUTH_CLIENT_ID, challengeId],
  )
  const row = pending.rows[0]
  if (!row) return NextResponse.json({ success: false, message: 'Pending Libro publication not found' }, { status: 404 })
  if (row.local_publication_id) {
    return NextResponse.json({
      success: true,
      state: 'finalized',
      publicationId: row.local_publication_id,
      publicationType: row.publication_type,
    })
  }
  try {
    const status = await getServiceHumanPublicationStatus({ userId: user.id, challengeId: row.service_challenge_id })
    if (status.state === 'finalized' && status.publicationId) {
      await reconcilePublicationStatus(row, status)
      return NextResponse.json({
        success: true,
        state: status.state,
        publicationId: status.publicationId,
        publicationType: row.publication_type,
      })
    }
    return NextResponse.json({
      success: true, state: status.state, transactionHash: status.transactionHash,
      publicationId: status.publicationId, signingUrl: status.signingUrl,
    }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    if ((error as { code?: string })?.code === 'NOT_FOUND') {
      return NextResponse.json({ success: true, state: 'expired' })
    }
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Libro status lookup failed',
    }, { status: 502 })
  }
}

// Record wallet submission before polling. Finalization still verifies the receipt.
export async function PUT(request: NextRequest, context: { params: Promise<{ draftId: string }> }) {
  const retired = retiredLibroWriterResponse()
  if (retired) return retired
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ message: 'Authentication required' }, { status: 401 })
  const { draftId } = await context.params
  const body = await request.json().catch(() => null)
  if (!/^[0-9a-f-]{36}$/i.test(body?.registrationId) || !/^0x[0-9a-f]{64}$/i.test(body?.userOpHash)) {
    return NextResponse.json({ message: 'Invalid wallet submission' }, { status: 400 })
  }
  const saved = await pool.query(
    `UPDATE libro_publish_registrations SET user_op_hash = $1
     WHERE id = $2 AND "draftId" = $3 AND "userId" = $4 AND finalized_at IS NULL
       AND transaction_hash IS NULL AND (user_op_hash IS NULL OR user_op_hash = $1)`,
    [body.userOpHash.toLowerCase(), body.registrationId, draftId, user.id],
  )
  return NextResponse.json({ success: Boolean(saved.rowCount) }, { status: saved.rowCount ? 200 : 409 })
}
