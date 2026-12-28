import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth-user'
import { pool } from '@/lib/db'
import { retiredLibroWriterResponse } from '@/lib/libro-service/cutover'

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ registrationId: string }> }
): Promise<NextResponse> {
  const retired = retiredLibroWriterResponse()
  if (retired) return retired
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ success: false, message: 'Authentication required' }, { status: 401 })

  const { registrationId } = await params
  const hash = (await req.json().catch(() => null))?.userOpHash
  if (typeof hash !== 'string' || !/^0x[0-9a-f]{64}$/i.test(hash)) {
    return NextResponse.json({ success: false, message: 'Invalid user operation hash' }, { status: 400 })
  }
  const saved = await pool.query(
    `UPDATE libro_agent_registrations SET user_op_hash = $3
     WHERE id = $1 AND "userId" = $2 AND transaction IS NOT NULL AND transaction_hash IS NULL
       AND finalized_at IS NULL AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP
       AND (user_op_hash IS NULL OR user_op_hash = $3) RETURNING id`,
    [registrationId, user.id, hash.toLowerCase()]
  )
  if (!saved.rows.length) {
    return NextResponse.json({ success: false, message: 'Cannot save this agent submission' }, { status: 409 })
  }
  return NextResponse.json({ success: true })
}
