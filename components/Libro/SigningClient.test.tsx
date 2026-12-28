// @vitest-environment happy-dom
import React, { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendSponsoredWorldTransaction } from '@/lib/libro-service/sponsored-transaction'
import { waitForUserOperation } from '@/lib/libro-service/wallet-receipt'
import { AgentSigningClient } from './AgentSigningClient'
import { ClaimClient } from './ClaimClient'
import { SigningClient } from './SigningClient'

const widget = vi.hoisted(() => ({ props: null as null | {
  open: boolean
  onOpenChange: (open: boolean) => void
  require_user_presence?: boolean
  existing_session_id: string
  constraints: unknown
} }))
vi.mock('@worldcoin/idkit', () => ({
  CredentialRequest: (identifier: string, options: { signal: string }) => ({ identifier, ...options }),
  IDKitSessionWidget: (props: typeof widget.props) => { widget.props = props; return null },
}))
vi.mock('@/lib/libro-service/sponsored-transaction', () => ({ sendSponsoredWorldTransaction: vi.fn() }))
vi.mock('@/lib/libro-service/wallet-receipt', () => ({ waitForUserOperation: vi.fn() }))

let container: HTMLDivElement
let root: Root
const fetcher = vi.hoisted(() => vi.fn())
vi.mock('@/lib/libro-service/browser-mcp', () => ({ browserMcp: fetcher }))
const context = { appId: 'app_test', environment: 'staging', rpContext: {}, signalText: '{}', existingSessionId: 'session_test' }

beforeEach(() => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  vi.mocked(sendSponsoredWorldTransaction).mockReset()
  vi.mocked(waitForUserOperation).mockReset()
  fetcher.mockReset()
  widget.props = null
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

async function mount() {
  await act(async () => { root.render(<StrictMode><SigningClient capability="test-capability" /></StrictMode>) })
}

describe('automatic publication signing', () => {
  it('opens World ID on mount without a button and starts once under Strict Mode', async () => {
    fetcher.mockResolvedValue(context)
    await mount()
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('signing_context', { capability: 'test-capability' })
    expect(widget.props?.open).toBe(true)
    expect(container.querySelector('button')).toBeNull()
  })
  it('automatically resumes a prepared registration and finalizes without another proof', async () => {
    fetcher.mockResolvedValueOnce({ prepared: { registrationId: 'registration', transactionHash: '0xabc', submissionMethod: 'libro_relayer' } })
      .mockResolvedValueOnce({ publicationId: 'publication' })
    await mount()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls[1][0]).toBe('signing_finalize')
    expect(widget.props).toBeNull()
    expect(container.textContent).toContain('signed and published')
    expect(container.querySelector('button')).toBeNull()
  })
  it('requests a publication-bound human session proof without optional presence checking', async () => {
    fetcher.mockResolvedValue(context)
    await mount()
    expect(widget.props?.require_user_presence).toBe(false)
    expect(widget.props?.existing_session_id).toBe(context.existingSessionId)
    expect(widget.props?.constraints).toEqual({ identifier: 'proof_of_human', signal: context.signalText })
  })
  it('shows retry only after an error and restarts when requested', async () => {
    fetcher.mockRejectedValueOnce(new Error('Service unavailable')).mockResolvedValueOnce(context)
    await mount()
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Service unavailable')
    await act(async () => { container.querySelector('button')!.click() })
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(widget.props?.open).toBe(true)
    expect(container.querySelector('button')).toBeNull()
  })
  it('does not automatically reopen verification after cancellation', async () => {
    fetcher.mockResolvedValue(context)
    await mount()
    await act(async () => { widget.props!.onOpenChange(false) })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(widget.props?.open).toBe(false)
    expect(container.querySelector('button')?.textContent).toBe('Try again')
  })
})

describe.each(['handle', 'agent', 'publication'])('%s signing recovery', kind => {
  const capability = 'test-capability'
  const prefix = kind === 'publication' ? 'signing_' : kind + '_signing_'
  const userOpHash = '0x' + 'a'.repeat(64)
  const transactionHash = '0x' + 'b'.repeat(64)
  const prepared = { transaction: { chainId: 480 }, ...(kind === 'handle' ? { requestId: 'claim' } : { registrationId: kind }) }
  const request = kind === 'publication' ? { capability, registrationId: kind } : { capability }
  const key = 'libro:wallet:' + ('requestId' in prepared ? prepared.requestId : prepared.registrationId)

  async function start() {
    if (kind === 'publication') {
      const retry = container.querySelector('button')
      if (retry) await act(async () => retry.click())
      else await mount()
      return
    }
    const Client = kind === 'handle' ? ClaimClient : AgentSigningClient
    await act(async () => root.render(<Client capability={capability} signal="signal" />))
    await act(async () => container.querySelector('button')!.click())
  }

  it.each([true, false])('retries a lost acknowledgement without resubmitting (storage available: %s)', async available => {
    if (!available) vi.stubGlobal('localStorage', undefined)
    fetcher.mockResolvedValueOnce({ prepared }).mockRejectedValueOnce(new Error('offline'))
    vi.mocked(sendSponsoredWorldTransaction).mockResolvedValue(userOpHash)
    await start()
    expect(waitForUserOperation).not.toHaveBeenCalled()
    if (available) expect(localStorage.getItem(key)).toBe(userOpHash)
    fetcher.mockResolvedValueOnce({ prepared }).mockResolvedValueOnce({ saved: true }).mockResolvedValueOnce({ publicationId: '123' })
    vi.mocked(waitForUserOperation).mockResolvedValue(transactionHash)
    await start()
    expect(sendSponsoredWorldTransaction).toHaveBeenCalledTimes(1)
    if (kind === 'publication') expect(container.textContent).toContain('signed and published')
    expect(fetcher.mock.calls.map(call => call[0])).toEqual(['context', 'submission', 'context', 'submission', 'finalize'].map(name => prefix + name))
    expect(fetcher).toHaveBeenNthCalledWith(4, prefix + 'submission', { ...request, userOpHash })
    expect(fetcher).toHaveBeenLastCalledWith(prefix + 'finalize', {
      ...request, userOpHash, transactionHash, ...(kind === 'publication' && { submissionMethod: 'world_wallet' }),
    })
    expect(widget.props).toBeNull()
  })

  it('recovers an unacknowledged operation on reopening and clears it after saving', async () => {
    localStorage.setItem(key, userOpHash)
    fetcher.mockResolvedValueOnce({ prepared }).mockResolvedValueOnce({ saved: true }).mockResolvedValueOnce({})
    vi.mocked(waitForUserOperation).mockResolvedValue(transactionHash)
    await start()
    expect(sendSponsoredWorldTransaction).not.toHaveBeenCalled()
    expect(fetcher).toHaveBeenNthCalledWith(2, prefix + 'submission', { ...request, userOpHash })
    expect(waitForUserOperation).toHaveBeenCalledWith(userOpHash)
    expect(localStorage.getItem(key)).toBeNull()
  })

  it('uses the saved wallet operation even after polling times out', async () => {
    fetcher.mockResolvedValue({ prepared: { ...prepared, userOpHash } })
    vi.mocked(waitForUserOperation).mockRejectedValueOnce(new Error('pending')).mockResolvedValueOnce(transactionHash)
    await start()
    await start()
    expect(waitForUserOperation).toHaveBeenCalledWith(userOpHash)
    expect(sendSponsoredWorldTransaction).not.toHaveBeenCalled()
    expect(fetcher.mock.calls.map(call => call[0])).toEqual([prefix + 'context', prefix + 'context', prefix + 'finalize'])
    expect(widget.props).toBeNull()
  })

  it('relays only when the wallet cannot submit', async () => {
    fetcher.mockResolvedValueOnce({ prepared }).mockResolvedValueOnce({ transactionHash }).mockResolvedValueOnce({})
    vi.mocked(sendSponsoredWorldTransaction).mockResolvedValueOnce(null)
    await start()
    expect(fetcher.mock.calls.map(call => call[0])).toEqual([prefix + 'context', prefix + 'relay', prefix + 'finalize'])
    expect(waitForUserOperation).not.toHaveBeenCalled()
  })

  it('resumes a relayed transaction directly at finalization', async () => {
    fetcher.mockResolvedValueOnce({ prepared: { ...prepared, transactionHash } }).mockResolvedValueOnce({})
    await start()
    expect(sendSponsoredWorldTransaction).not.toHaveBeenCalled()
    expect(waitForUserOperation).not.toHaveBeenCalled()
    expect(fetcher).toHaveBeenLastCalledWith(prefix + 'finalize', expect.objectContaining({ capability, transactionHash }))
  })
})
