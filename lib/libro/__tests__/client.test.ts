import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const miniKitMock = vi.hoisted(() => ({
  install: vi.fn(),
  isInstalled: vi.fn(),
  sendTransaction: vi.fn(),
  signTypedData: vi.fn(),
}))

vi.mock('@worldcoin/minikit-js', () => ({
  MiniKit: miniKitMock,
}))

import {
  isNativeLibroTransactionAvailable,
  sendLibroRegistrationTransaction,
  signLibroAgentDocument,
} from '../client'
import { createAgentDocumentTypedData } from '../agent'
import type { LibroRegistrationTransaction } from '../proof'

const transaction: LibroRegistrationTransaction = {
  chainId: 480,
  transactions: [{
    to: '0x1111111111111111111111111111111111111111' as const,
    data: '0x1234' as const,
    value: '0x0' as const,
  }],
}

function worldAppWindow(versions: number[] | undefined) {
  return {
    WorldApp: {
      supported_commands: [{ name: 'send-transaction', supported_versions: versions }],
    },
  }
}

describe('Libro MiniKit transactions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('window', worldAppWindow([2]))
    miniKitMock.install.mockReturnValue({ success: true })
    miniKitMock.isInstalled.mockReturnValue(true)
    miniKitMock.sendTransaction.mockResolvedValue({
      executedWith: 'minikit',
      data: { userOpHash: '0xabc' },
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it.each([{ versions: [2] }, { versions: [1, 2] }])('accepts transaction versions $versions', ({ versions }) => {
    vi.stubGlobal('window', worldAppWindow(versions))
    expect(isNativeLibroTransactionAvailable()).toBe(true)
  })

  it.each([
    { versions: [1] },
    { versions: [] },
    { versions: undefined },
  ])('blocks native submissions without transaction v2 support ($versions)', async ({ versions }) => {
    vi.stubGlobal('window', worldAppWindow(versions))
    expect(isNativeLibroTransactionAvailable()).toBe(false)
    await expect(sendLibroRegistrationTransaction(transaction)).rejects.toThrow('Update World App')
    expect(miniKitMock.sendTransaction).not.toHaveBeenCalled()
  })

  it('uses the native World wallet transaction command', async () => {
    await expect(sendLibroRegistrationTransaction(transaction)).resolves.toEqual({
      userOpHash: '0xabc',
    })
    expect(miniKitMock.sendTransaction).toHaveBeenCalledWith(transaction)
  })

  it('keeps off-chain document signing independent of transaction support', async () => {
    vi.stubGlobal('window', worldAppWindow([1]))
    const address = transaction.transactions[0].to
    const hash = '0x' + 'a'.repeat(64)
    const typedData = createAgentDocumentTypedData({
      chainId: 480, registryAddress: address, registrationHash: hash,
      documentSignalHash: hash, documentNonce: hash, signedAt: 1,
    })
    miniKitMock.signTypedData.mockResolvedValue({ executedWith: 'minikit', data: { address, signature: '0xabc' } })
    await expect(signLibroAgentDocument(typedData)).resolves.toEqual({ address, signature: '0xabc' })
    expect(miniKitMock.sendTransaction).not.toHaveBeenCalled()
  })

  it('rejects non-MiniKit transaction execution', async () => {
    miniKitMock.sendTransaction.mockResolvedValue({
      executedWith: 'fallback',
      data: {},
    })

    await expect(sendLibroRegistrationTransaction(transaction)).rejects.toThrow(
      'Publication registration must be authorized by the World wallet inside World App.'
    )
  })

  it('reports unavailable when the send-transaction command is missing', () => {
    vi.stubGlobal('window', { WorldApp: { supported_commands: [] } })

    expect(isNativeLibroTransactionAvailable()).toBe(false)
  })
})
