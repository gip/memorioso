import { checkVercelRegistries } from './registry-config'
import { readFileSync } from 'node:fs'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { canonicalPublicationSignal, hashPublicationSignal, parseLibroPublication, parseLibroPublicationV3, v2PublicationCommitment, canonicalV2PublicationSignal, registryProtocolVersion, requireV2Registry, type LibroPublicationV3Payload } from './index'
const vectors = JSON.parse(readFileSync(new URL('../fixtures/publication-v2-vectors.json', import.meta.url), 'utf8'))
afterEach(() => vi.unstubAllEnvs())
describe('Libro v2 commitments', () => {
  it('keeps the published protocol examples aligned with all commitment vectors', () => {
    const doc = readFileSync(new URL('../../skill/references/protocol.md', import.meta.url), 'utf8')
    const examples = [...doc.matchAll(/```json\n([\s\S]*?)\n```/g)].map(match => parseLibroPublicationV3(JSON.parse(match[1])))
    expect(examples.map(canonicalV2PublicationSignal)).toEqual(vectors.map((v: { signal: string }) => v.signal))
  })

  it('matches shared Solidity golden vectors for original, v1 update and agent update', () => {
    for (const vector of vectors) {
      const publication = parseLibroPublicationV3(vector.publication)
      expect(v2PublicationCommitment(publication).payloadHash).toBe(vector.payloadHash)
      expect(canonicalPublicationSignal(publication)).toBe(vector.signal)
      expect(hashPublicationSignal(vector.signal)).toBe(vector.signalHash)
    }
  })
  it('binds content, predecessor, handle, class and contract', () => {
    const original = vectors[1].publication as LibroPublicationV3Payload
    const hash = canonicalV2PublicationSignal(original)
    const variants = [
      {...original, publication_content: {html:'<p>Tampered</p>'}},
      {...original, previous_publication: {...original.previous_publication!, signal_hash: `0x${'ab'.repeat(32)}`}},
      {...original, author_handle_hash_libro:`0x${'cd'.repeat(32)}`},
      {...original, publication_registry:`0x${'ef'.repeat(20)}`},
      vectors[2].publication,
    ]
    for (const variant of variants) expect(canonicalV2PublicationSignal(variant)).not.toBe(hash)
  })
  it('rejects inconsistent revision metadata and unsupported World ID versions', () => {
    for (const delta of [{revision_number:2},{initially_published_at:'2026-07-20T12:00:00.000Z'},{world_id_protocol_version:'3.0'}]) {
      expect(() => parseLibroPublication({...vectors[0].publication,...delta})).toThrow()
    }
    expect(() => parseLibroPublication({...vectors[1].publication, previous_publication:{...vectors[1].publication.previous_publication,chain_id:1}})).toThrow()
  })
  it('requires explicit distinct trusted v1 and v2 deployments', () => {
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS','0x1111111111111111111111111111111111111111')
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS','0x2222222222222222222222222222222222222222')
    expect(requireV2Registry()).toBe(vectors[0].publication.publication_registry)
    expect(registryProtocolVersion(requireV2Registry())).toBe('libro-v2')
    expect(registryProtocolVersion('0x3333333333333333333333333333333333333333')).toBeNull()
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS','')
    expect(requireV2Registry).toThrow()
  })
})

describe('Vercel registry preflight', () => {
  it.each([{ VERCEL_ENV: 'production' }, { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'stage' }])('checks both registry addresses on %o', target => {
    const v1 = vectors[1].publication.previous_publication.registry_address
    const env = { ...target, NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS: v1 }
    for (const v2 of ['', 'invalid', v1, '0x' + '0'.repeat(40)]) {
      expect(() => checkVercelRegistries({ ...env, NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS: v2 })).toThrow('NEXT_PUBLIC_LIBRO_V2')
    }
    expect(() => checkVercelRegistries({ ...env, NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS: vectors[0].publication.publication_registry })).not.toThrow()
  })
  it('supports a local build without any deployment environment', () => {
    expect(() => checkVercelRegistries({})).not.toThrow()
  })
})
