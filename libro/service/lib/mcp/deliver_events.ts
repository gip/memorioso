import { cleanupAbandonedChallenges } from '@/lib/human-publications'
import { z } from 'zod'
import { assertInternalDeliveryRequest, deliverPendingEvents } from '@/lib/events'

export const schema = z.object({})

export async function execute(request: Request) {
  assertInternalDeliveryRequest(request)
  const result = await deliverPendingEvents()
  await cleanupAbandonedChallenges()
  return result
}
