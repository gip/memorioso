// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { LatestPublicationsLoadMore } from './LoadMore'
import { FEED_EXHAUSTED_MESSAGE } from './PublicationCard'

const fetcher = vi.fn()
let root: Root
let container: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', fetcher.mockReset())
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('offers a retry after a failure instead of claiming the feed has ended', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await act(async () => root.render(<LatestPublicationsLoadMore pageSize={5} type="article" initialOffset={5} />))
  const click = () => act(async () => container.querySelector('button')!.click())

  for (const failure of [
    async () => { throw new Error('offline') },
    async () => Response.json({ success: false }, { status: 500 }),
  ]) {
    fetcher.mockImplementation(failure)
    await click()
    expect(container.querySelector('[role="alert"]')).not.toBeNull()
    expect(container.querySelector('button')?.textContent).toBe('Try again')
    expect(container.textContent).not.toContain(FEED_EXHAUSTED_MESSAGE)
  }

  fetcher.mockImplementation(async () => Response.json({ success: true, publications: [], hasMore: false }))
  await click()
  expect(fetcher).toHaveBeenLastCalledWith('/api/publications/latest?limit=5&offset=5&type=article')
  expect(container.querySelector('[role="alert"]')).toBeNull()
  expect(container.textContent).toContain(FEED_EXHAUSTED_MESSAGE)
})
