import { describe, expect, it } from 'vitest'
import type { LibroPublicationSummary } from '@libro/core'
import { serviceSummaryToPublicationInfo } from './client'

const summary: LibroPublicationSummary = {
  id: '42',
  authorId: 'author-1',
  signalHash: `0x${'a'.repeat(64)}`,
  authorshipClass: 'human',
  publicationDate: '2026-08-18T00:00:00.000Z',
  authorName: 'Ada',
  title: 'Title',
  subtitle: '',
  excerpt: 'Excerpt',
  publicationType: 'article',
  modifiedAt: '2026-08-18T00:00:00.000Z',
}

describe('serviceSummaryToPublicationInfo authorship label', () => {
  it.each([
    [{}, 'Signed by a human'],
    [{ authorshipClass: 'agent' as const }, 'Human-authorized agent'],
    [{ legacyProof: true }, 'Legacy signature'],
  ])('maps %o to %s', (overrides, label) => {
    expect(serviceSummaryToPublicationInfo({ ...summary, ...overrides }, 'public').authorship_label).toBe(label)
  })
})
