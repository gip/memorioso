// @vitest-environment happy-dom
import React, { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PublicationList } from './index'

const fetcher = vi.fn()
let root: Root
let container: HTMLDivElement
const publication = (id: string) => ({
  id, publication_title: `Title ${id}`, publication_date: '2026-12-20T10:00:00Z', author_name_libro: 'Alice', publication_type: 'article',
})
const page = (ids: string[], hasMore: boolean) => Response.json({ success: true, publications: ids.map(publication), hasMore })
const links = () => [...container.querySelectorAll('a')].map((link) => link.getAttribute('href'))
const render = (props: Partial<React.ComponentProps<typeof PublicationList>> = {}) =>
  act(async () => root.render(<StrictMode><PublicationList endpoint="/api/list?type=all" pageSize={2} {...props} /></StrictMode>))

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

it('loads page one once even when effects run twice, then appends the next page', async () => {
  fetcher.mockImplementation(async (url: string) => url.endsWith('offset=0') ? page(['1', '2'], true) : page(['3'], false))
  await render()
  expect(links()).toEqual(['/article/1', '/article/2'])
  await act(async () => container.querySelector('button')!.click())
  expect(fetcher).toHaveBeenLastCalledWith('/api/list?type=all&limit=2&offset=2')
  expect(links()).toEqual(['/article/1', '/article/2', '/article/3'])
  expect(container.querySelector('button')).toBeNull()
})

it('waits to be asked when the server already rendered page one', async () => {
  await render({ initialOffset: 2 })
  expect(fetcher).not.toHaveBeenCalled()
  expect(container.querySelector('button')?.textContent).toBe('Show more')
})

it('offers a retry after a failure instead of claiming the list is empty', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  fetcher.mockImplementation(async () => Response.json({ success: false }, { status: 500 }))
  await render({ empty: 'Nothing here.' })
  expect(container.querySelector('[role="alert"]')).not.toBeNull()
  expect(container.textContent).not.toContain('Nothing here.')
  fetcher.mockImplementation(async () => page([], false))
  await act(async () => container.querySelector('button')!.click())
  expect(container.textContent).toContain('Nothing here.')
})
