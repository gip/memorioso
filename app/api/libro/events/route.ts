import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { projectLibroEvent, type LibroEvent } from '@/lib/libro-service/project-event'

function validSignature(timestamp: string, body: string, supplied: string): boolean {
  const secret = process.env.LIBRO_WEBHOOK_SECRET
  if (!secret || !/^v1=[0-9a-f]{64}$/.test(supplied)) return false
  const expected = `v1=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`
  const left = Buffer.from(supplied)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text()
  const timestamp = request.headers.get('x-libro-timestamp') || ''
  const signature = request.headers.get('x-libro-signature') || ''
  const eventId = request.headers.get('x-libro-event-id') || ''
  const timestampMs = Number(timestamp) * 1000
  if (!Number.isFinite(timestampMs) || Math.abs(Date.now() - timestampMs) > 5 * 60_000 || !validSignature(timestamp, rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid or stale Libro webhook signature' }, { status: 401 })
  }

  let event: LibroEvent
  try {
    event = JSON.parse(rawBody) as LibroEvent
    if (event.id !== eventId || !/^[0-9a-f-]{36}$/i.test(event.id)) throw new Error('Event id mismatch')
    if (event.type !== 'publication.finalized' && event.type !== 'author.updated') throw new Error('Unsupported event type')
  } catch {
    return NextResponse.json({ error: 'Invalid Libro event' }, { status: 400 })
  }

  try {
    return NextResponse.json(await projectLibroEvent(event))
  } catch (error) {
    console.error('Failed to process Libro event', { eventId: event.id, error })
    return NextResponse.json({ error: 'Libro event could not be reconciled' }, { status: 409 })
  }
}
