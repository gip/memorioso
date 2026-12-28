import { finalizeHandleSigning } from '@/lib/handle-claims'
import { ServiceError } from '@/lib/errors'
import { z } from 'zod'

export const schema = z.object({
  capability: z.string().min(1),
  transactionHash: z.string().regex(/^0x[0-9a-f]{64}$/i),
  userOpHash: z.string().regex(/^0x[0-9a-f]{64}$/i).optional(),
})

export async function execute(args: z.infer<typeof schema>) {
  const body = args
  if (!body.transactionHash) throw new ServiceError('INVALID_REQUEST', 'transactionHash is required', 400)
  return await finalizeHandleSigning(args.capability, body.transactionHash, body.userOpHash)
}
