// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readLocalDraft, writeLocalDraft } from '@/lib/local-draft'
import { Draft } from './index'

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  user: { id: 1 },
  keyStatus: 'disabled',
  edit: null as null | ((title: string) => void),
}))
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }))
vi.mock('@/lib/world-id/client-auth', () => ({
  useWorldIdAuth: () => ({ status: 'authenticated', user: mocks.user }),
}))
vi.mock('@/lib/draft-crypto/provider', () => ({
  useDraftKey: () => ({ status: mocks.keyStatus, key: null }),
}))
vi.mock('@worldcoin/minikit-js/minikit-provider', () => ({ useMiniKit: () => ({ isInstalled: false }) }))
vi.mock('@worldcoin/minikit-react', () => ({ useUserOperationReceipt: () => ({}) }))
vi.mock('@worldcoin/idkit', () => ({ CredentialRequest: vi.fn(), IDKitSessionWidget: () => null }))
vi.mock('@/components/Editor', () => ({
  default: ({ setTitle }: { setTitle: (title: string) => void }) => { mocks.edit = setTitle; return null },
}))
vi.mock('@/components/DraftPassphrase', () => ({ DraftEncryptionSetup: () => null }))

const storedDraft = {
  id: 'draft-1', title: 'Existing title', subtitle: '', content: { html: '<p>Existing prose</p>' },
  authorId: 'author-1', publicationType: 'article', access: 'public', status: 'draft', encryption: 'none',
}
const anonymous = { title: 'Device only', subtitle: '', content: { html: '<p>Unpublished</p>' } }
const revisionScope = { userId: 1, publicationId: '101' }
const revision = {
  title: 'Published title', subtitle: '', content: { html: '<p>Published</p>' },
  previousPublicationId: '101', authorId: 'author-1', publicationType: 'article', access: 'gated',
} as const
const fetcher = vi.fn()
let resolveAuthors: (response: Response) => void
let root: Root
let container: HTMLDivElement

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', fetcher)
  localStorage.clear()
  mocks.keyStatus = 'disabled'
  mocks.edit = null
  fetcher.mockReset()
  const authors = new Promise<Response>((resolve) => { resolveAuthors = resolve })
  fetcher.mockImplementation((url: string, options?: RequestInit) => {
    if (url === '/api/authors') return authors.then(response => response.clone())
    if (url === '/api/publications/101/revision') return Promise.resolve(Response.json({ draft: revision, revisionNumber: 2 }))
    if (url === '/api/draft' && options?.method === 'POST') {
      return Promise.resolve(Response.json({ success: true, draft: { ...JSON.parse(String(options.body)), status: 'editing', edit_version: 0 } }))
    }
    if (options?.method === 'PUT') return Promise.resolve(Response.json({ success: true, draft: storedDraft }))
    return Promise.resolve(Response.json({ success: true, data: storedDraft }))
  })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function mount() {
  await act(async () => root.render(<Draft draftId="draft-1" initialType={null} />))
}

async function loadAuthors() {
  await act(async () => resolveAuthors(Response.json({ success: true, authors: [{ id: 'author-1', name: 'Author', handle: 'author' }] })))
}

const writes = () => fetcher.mock.calls.filter(([, options]) => options?.method === 'PUT')
const creations = () => fetcher.mock.calls.filter(([, options]) => options?.method === 'POST')
const autosave = () => act(async () => { await vi.advanceTimersByTimeAsync(1500) })

async function openRevision() {
  await act(async () => root.render(<Draft draftId={null} initialType={null} revisionSourceId="101" />))
  await loadAuthors()
}

it('does not adopt or clear anonymous work when starting a revision', async () => {
  writeLocalDraft(anonymous)
  const original = readLocalDraft()
  await openRevision()
  expect(creations()).toHaveLength(0)
  await autosave()
  expect(creations()).toHaveLength(1)
  expect(JSON.parse(creations()[0][1].body)).toMatchObject(revision)
  expect(readLocalDraft()).toEqual(original)
})

it('restores locked revision edits on the same update link and clears just that copy after saving', async () => {
  writeLocalDraft(anonymous)
  mocks.keyStatus = 'locked'
  await openRevision()
  await act(async () => mocks.edit!('Device revision'))
  await autosave()
  expect(creations()).toHaveLength(0)
  expect(readLocalDraft(revisionScope)).toMatchObject({ title: 'Device revision', access: 'gated' })
  expect(readLocalDraft()).toMatchObject(anonymous)

  await act(async () => root.render(null))
  mocks.keyStatus = 'disabled'
  await openRevision()
  await autosave()
  expect(creations()).toHaveLength(1)
  expect(JSON.parse(creations()[0][1].body)).toMatchObject({ ...revision, title: 'Device revision' })
  expect(readLocalDraft(revisionScope)).toBeNull()
  expect(readLocalDraft()).toMatchObject(anonymous)
})

it('backs up a failed first revision save separately from anonymous work', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  writeLocalDraft(anonymous)
  await openRevision()
  await act(async () => mocks.edit!('Retry this'))
  fetcher.mockResolvedValueOnce(Response.json({ message: 'Unavailable' }, { status: 503 }))
  await autosave()
  expect(container.textContent).toContain('Saved on this device')
  expect(readLocalDraft(revisionScope)?.title).toBe('Retry this')
  expect(readLocalDraft()).toMatchObject(anonymous)
})

it('still adopts an anonymous draft once the author is ready', async () => {
  writeLocalDraft(anonymous)
  await act(async () => root.render(<Draft draftId={null} initialType={null} />))
  await loadAuthors()
  await autosave()
  expect(creations()).toHaveLength(1)
  expect(JSON.parse(creations()[0][1].body)).toMatchObject(anonymous)
  expect(readLocalDraft()).toBeNull()
})

it('keeps a newer device copy written while the original is being adopted', async () => {
  writeLocalDraft(anonymous)
  await act(async () => root.render(<Draft draftId={null} initialType={null} />))
  const save = Promise.withResolvers<Response>()
  fetcher.mockReturnValueOnce(save.promise)
  await loadAuthors()
  expect(creations()).toHaveLength(1)
  writeLocalDraft({ ...anonymous, title: 'Newer work' })
  const sent = JSON.parse(creations()[0][1].body)
  await act(async () => save.resolve(Response.json({ success: true, draft: sent })))
  expect(readLocalDraft()?.title).toBe('Newer work')
})

it('keeps edits made while the author is loading separate from anonymous work', async () => {
  writeLocalDraft(anonymous)
  const scope = { userId: 1, draftId: storedDraft.id }
  await mount()
  await act(async () => mocks.edit!('Unsynced edit'))
  await autosave()
  expect(readLocalDraft(scope)?.title).toBe('Unsynced edit')
  await act(async () => root.render(null))
  await mount()
  await loadAuthors()
  await autosave()
  expect(writes()).toHaveLength(1)
  expect(JSON.parse(writes()[0][1].body).title).toBe('Unsynced edit')
  expect(readLocalDraft(scope)).toBeNull()
  expect(readLocalDraft()).toMatchObject(anonymous)
})

it('does not apply stale device edits over a newer server version', async () => {
  const scope = { userId: 1, draftId: storedDraft.id }
  writeLocalDraft({ ...anonymous, editVersion: 2 }, scope)
  fetcher.mockResolvedValueOnce(Response.json({ success: true, data: { ...storedDraft, edit_version: 3 } }))
  await mount()
  await loadAuthors()
  await autosave()
  expect(writes()).toHaveLength(0)
  expect(readLocalDraft(scope)).toMatchObject(anonymous)
})

it('keeps unrelated device work when a saved draft resumes a completed publication', async () => {
  writeLocalDraft(anonymous)
  fetcher.mockImplementation(async (url: string) => {
    if (url === '/api/authors') return Response.json({ success: true, authors: [] })
    if (url.includes('/publish/status')) return Response.json({ state: 'finalized', publicationId: '102' })
    return Response.json({ success: true, data: storedDraft, recovery: { service: true, challengeId: 'saved' } })
  })
  await mount()
  expect(mocks.router.replace).toHaveBeenCalledWith('/article/102?signed=1')
  expect(readLocalDraft()).toMatchObject(anonymous)
})

it('does not start saving an untouched draft while the login author is loading', async () => {
  await mount()
  expect(container.textContent).not.toContain('Saving')
  await loadAuthors()
  await act(async () => { await vi.advanceTimersByTimeAsync(1500) })
  expect(container.textContent).not.toContain('Saving')
  expect(writes()).toHaveLength(0)
  expect(localStorage.length).toBe(0)
})

it('saves edits made before the author finishes loading without a refresh', async () => {
  await mount()
  await act(async () => mocks.edit!('Changed title'))
  await loadAuthors()
  await act(async () => { await vi.advanceTimersByTimeAsync(1500) })
  expect(writes()).toHaveLength(1)
  expect(JSON.parse(writes()[0][1].body).title).toBe('Changed title')
  expect(container.textContent).not.toContain('Saving')
})

it('clears the saving indicator when an edit is reverted before the debounce fires', async () => {
  await mount()
  await loadAuthors()
  await act(async () => mocks.edit!('Changed title'))
  expect(container.textContent).toContain('Saving')
  await act(async () => mocks.edit!(storedDraft.title))
  await act(async () => { await vi.advanceTimersByTimeAsync(1500) })
  expect(container.textContent).not.toContain('Saving')
  expect(writes()).toHaveLength(0)
})
