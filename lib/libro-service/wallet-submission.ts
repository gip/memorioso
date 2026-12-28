import { sendSponsoredWorldTransaction } from './sponsored-transaction'
import { waitForUserOperation } from './wallet-receipt'

export type PreparedSigning = {
  transaction: Parameters<typeof sendSponsoredWorldTransaction>[0]
  transactionHash?: string | null
  userOpHash?: string | null
}

type Submission = { transactionHash: string; userOpHash?: string }
const pending = new Map<string, Promise<Submission>>()
const unacknowledged = new Map<string, string>()

type SigningActions = {
  save: (hash: string) => Promise<unknown>
  relay?: () => Promise<{ transactionHash: string }>
  send?: () => Promise<string | null>
  wait?: (hash: string) => Promise<string>
}

export function submitPreparedSigning(
  id: string,
  prepared: PreparedSigning,
  { save, relay, send = () => sendSponsoredWorldTransaction(prepared.transaction), wait = waitForUserOperation }: SigningActions,
): Promise<Submission> {
  const active = pending.get(id)
  if (active) return active

  async function submit() {
    // Keep only the operation hash while the server acknowledgement is outstanding.
    const key = 'libro:wallet:' + id
    function clearSavedOperation() {
      unacknowledged.delete(id)
      try { localStorage.removeItem(key) } catch { /* Already saved on the server. */ }
    }
    if (prepared.transactionHash) {
      clearSavedOperation()
      return { transactionHash: prepared.transactionHash, userOpHash: prepared.userOpHash ?? undefined }
    }
    let hash = prepared.userOpHash
    if (!hash) {
      hash = unacknowledged.get(id)
      try { hash ??= localStorage.getItem(key) } catch { /* Storage may be unavailable. */ }
      hash ??= await send()
      if (hash === null && relay) return relay()
      if (!hash || !/^0x[0-9a-f]{64}$/i.test(hash)) throw new Error('Invalid wallet operation hash')
      unacknowledged.set(id, hash)
      try { localStorage.setItem(key, hash) } catch { /* Same-page retries can still recover. */ }
      await save(hash)
    }
    clearSavedOperation()
    return { userOpHash: hash, transactionHash: await wait(hash) }
  }

  const submission = submit().finally(() => pending.delete(id))
  pending.set(id, submission)
  return submission
}
