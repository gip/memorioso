// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_SCRIPT, THEME_STORAGE_KEY } from '@/lib/theme'
import { ThemeToggle } from './index'

let root: Root
let systemDark = false
let onSystemChange: (() => void) | undefined
const html = document.documentElement

const choose = (value: string) =>
  act(async () => document.querySelector<HTMLInputElement>(`input[value="${value}"]`)!.click())
const checked = () => document.querySelector<HTMLInputElement>('input:checked')?.value

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  systemDark = false
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return systemDark },
    addEventListener: (_: string, listener: () => void) => { onSystemChange = listener },
    removeEventListener: () => { onSystemChange = undefined },
  }))
  localStorage.clear()
  html.className = 'font'
  document.body.innerHTML = '<div id="root"></div>'
  root = createRoot(document.getElementById('root')!)
  await act(async () => root.render(<ThemeToggle />))
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

describe('ThemeToggle', () => {
  it('saves an explicit choice and keeps it when the device setting changes', async () => {
    await choose('dark')
    expect(html.className).toBe('font dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    await choose('light')
    systemDark = true
    await act(async () => onSystemChange!())
    expect(html.classList.contains('dark')).toBe(false)
  })

  it('follows the device while set to system', async () => {
    expect(checked()).toBe('system')
    systemDark = true
    await act(async () => onSystemChange!())
    expect(html.classList.contains('dark')).toBe(true)
  })

  it('forgets the saved choice when returning to system', async () => {
    await choose('dark')
    await choose('system')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
    expect(html.classList.contains('dark')).toBe(false)
  })

  it('still switches when storage is blocked', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    await choose('dark')
    setItem.mockRestore()
    expect(html.classList.contains('dark')).toBe(true)
    expect(checked()).toBe('dark')
    await choose('system')
  })
})

describe('THEME_SCRIPT', () => {
  it.each([
    [null, false, false],
    [null, true, true],
    ['dark', false, true],
    ['light', true, false],
  ])('saved %s with a dark device %s gives dark %s', (saved, device, dark) => {
    if (saved) localStorage.setItem(THEME_STORAGE_KEY, saved)
    systemDark = device
    new Function(THEME_SCRIPT)()
    expect(html.classList.contains('dark')).toBe(dark)
  })
})
