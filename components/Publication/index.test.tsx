import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  canonicalPublicationSignal,
  extractReadableText,
  hashPublicationSignal,
  LIBRO_PUBLICATION_SCHEMA_V3,
  manifestElementId,
  parseLibroPublicationV3,
  type LibroEmbedManifestV1,
} from '@libro/core'
import vectors from '@/libro/core/fixtures/publication-v2-vectors.json'
import type { PublicationRecord } from '@/lib/db/objects'

const mocks = vi.hoisted(() => ({
  status: vi.fn(),
  revision: vi.fn(),
  versions: vi.fn(),
  user: vi.fn(),
  query: vi.fn(),
}))
vi.mock('next/server', () => ({ connection: async () => {} }))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/auth-user', () => ({ getAuthenticatedUser: mocks.user }))
vi.mock('@/lib/db', () => ({ pool: { query: mocks.query } }))
vi.mock('@/lib/publication-revisions', () => ({
  getPublicationVersionStatus: mocks.status,
  getPublicationRevision: mocks.revision,
  getPublicationVersions: mocks.versions,
}))

import { Publication } from '@/components/Publication'
import { NewerVersionNotice, PublicationHistory } from '@/components/PublicationRevisions'

const original = {
  publication_schema: 'libro.publication.human.v2',
  author_handle_libro: 'jack',
  publication_title: 'A title',
  publication_subtitle: 'A subtitle',
  publication_content: { html: '<p>The body</p>' },
  publication_date: '2026-12-28T21:14:00.000Z',
  version: '2',
} as unknown as PublicationRecord

const version = (id: string, revisionNumber: number) => ({
  publicationId: id, revisionNumber, publicationDate: '2026-12-28T21:14:00.000Z', publicationType: 'article',
})
const info = (revisionNumber: number, latest: string, isLatest: boolean) => ({
  revisionNumber, latestPublicationId: latest, isLatest, initiallyPublishedAt: '2026-12-27T21:14:00.000Z',
})
const props = { publicationId: '48', handle: 'jack' }
const render = async (component: typeof NewerVersionNotice) => renderToStaticMarkup(await component(props))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.user.mockResolvedValue(null)
  mocks.versions.mockResolvedValue([version('48', 1)])
  mocks.status.mockResolvedValue(info(1, '48', true))
})

describe('article order', () => {
  it('leads with the title and leaves the verification card for after the text', () => {
    const html = renderToStaticMarkup(
      <Publication publication={original} proofLink="/article/48/proof" noticeSlot={<i>notice</i>} historySlot={<i>history</i>} />
    )
    const order = ['notice', '<h1', 'A subtitle', '@jack', 'Signed by a human', 'The body', 'history', 'Publication verification']
    const positions = order.map(text => html.indexOf(text))
    expect(positions).not.toContain(-1)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    expect(html).not.toContain('Share text')
    expect(html).not.toContain('Version 1')
    expect(html.match(/<span aria-live="polite">Share<\/span>/g)).toHaveLength(1)
  })

  it('does not put the live seal on a publication that can no longer be verified', () => {
    const html = renderToStaticMarkup(
      <Publication publication={{ ...original, version: '1' }} proofLink="/article/48/proof" />
    )
    expect(html).toContain('Legacy signature')
    expect(html).not.toContain('Signed by a human')
    expect(html).not.toContain('/article/48/proof')
  })
})

describe('short verification', () => {
  const publication = parseLibroPublicationV3({
    ...vectors[0].publication,
    publication_title: '',
    publication_content: { html: '<p>Hello <strong>world</strong>!</p><p>Next line</p>' },
  })
  const record = { ...publication, version: '3' }
  const signalHash = hashPublicationSignal(canonicalPublicationSignal(publication))
  const manifest: LibroEmbedManifestV1 = {
    schema: 'libro-embed-v1',
    claim: 'human-signed',
    publication,
    registration: {
      chain_id: 480,
      registry_address: publication.publication_registry,
      signal_hash: signalHash,
      handle_hash: publication.author_handle_hash_libro,
      authorship_class: 'human',
      transaction_hash: `0x${'ab'.repeat(32)}`,
    },
  }

  it('links exactly the sanitized short body to its inline manifest for the extension', () => {
    const html = renderToStaticMarkup(<Publication publication={record} embedManifest={manifest} />)
    const id = manifestElementId(signalHash)
    const blocks = [...html.matchAll(/<div class="libro-human-signed[^"]*"([^>]*)>([\s\S]*?)<\/div>/g)]
    expect(blocks).toHaveLength(1)
    const [, attributes, body] = blocks[0]
    expect(attributes).toContain('data-libro-claim="human-signed"')
    expect(attributes).toContain(`data-libro-manifest="${id}"`)
    expect(attributes).toContain(`data-libro-signal-hash="${signalHash}"`)
    expect(html).toContain(`<script id="${id}" type="application/libro+json">`)
    expect(body).toContain('<p>Hello world!</p><p>Next line</p>')
    expect(extractReadableText(body)).toBe(extractReadableText(publication.publication_content.html))
  })

  it('keeps agent signatures out of the human verifier', () => {
    const agent = parseLibroPublicationV3({ ...vectors[2].publication, publication_title: '' })
    const agentManifest: LibroEmbedManifestV1 = {
      ...manifest,
      claim: 'human-authorized-agent',
      publication: agent,
      registration: {
        ...manifest.registration,
        signal_hash: hashPublicationSignal(canonicalPublicationSignal(agent)),
        handle_hash: agent.author_handle_hash_libro,
        authorship_class: 'agent',
      },
    }
    const html = renderToStaticMarkup(
      <Publication publication={{ ...agent, version: '3' }} embedManifest={agentManifest} />
    )
    expect(html).toContain('data-libro-claim="human-authorized-agent"')
    expect(html).not.toContain('libro-human-signed')
  })

  it('leaves a short without a manifest unmarked', () => {
    const html = renderToStaticMarkup(<Publication publication={record} />)
    expect(html).not.toContain('libro-human-signed')
    expect(html).not.toContain('application/libro+json')
  })
})

describe('version details', () => {
  it.each(['A title', ''])('dates an update in the byline (title: "%s")', title => {
    const html = renderToStaticMarkup(<Publication publication={{
      ...original, publication_title: title, publication_schema: LIBRO_PUBLICATION_SCHEMA_V3, revision_number: 2,
    } as unknown as PublicationRecord} />)
    expect(html).toContain(' · Updated ')
    expect(html).toContain('Version 2')
  })

  it('says nothing about versions on an original', async () => {
    expect(await render(NewerVersionNotice)).toBe('')
    expect(await render(PublicationHistory)).toBe('')
  })

  it('links a superseded version to the latest one', async () => {
    mocks.status.mockResolvedValue(info(1, '49', false))
    mocks.versions.mockResolvedValue([version('49', 2), version('48', 1)])
    expect(await render(NewerVersionNotice)).toContain('href="/article/49"')
    expect(await render(PublicationHistory)).toContain('Version history')
  })

  it('keeps the owner able to publish a new version of an original', async () => {
    mocks.user.mockResolvedValue({ id: 1 })
    mocks.query.mockResolvedValue({ rows: [{ id: 'author' }] })
    expect(await render(PublicationHistory)).toContain('/d/new?revise=48')
  })

  it('discloses an unavailable status without claiming a newer version', async () => {
    mocks.status.mockRejectedValue(new Error('offline'))
    mocks.revision.mockResolvedValue(info(1, '48', true))
    expect(await render(NewerVersionNotice)).toBe('')
    expect(await render(PublicationHistory)).toContain('temporarily unavailable')
  })
})
