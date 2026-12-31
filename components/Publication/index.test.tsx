import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LIBRO_PUBLICATION_SCHEMA_V3 } from '@libro/core'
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
