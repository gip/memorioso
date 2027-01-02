import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Page from './page'

const V1 = '0x1111111111111111111111111111111111111111'
const V2 = '0x2222222222222222222222222222222222222222'

afterEach(() => vi.unstubAllEnvs())

describe('Libro protocol page', () => {
  it('links to each configured registry', () => {
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS', V1)
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS', V2)
    const html = renderToStaticMarkup(<Page />)
    expect(html).toContain(`https://worldscan.org/address/${V1}`)
    expect(html).toContain(`https://worldscan.org/address/${V2}`)
  })

  it('never presents an unconfigured registry as a contract', () => {
    vi.stubEnv('NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS', '')
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS', '')
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS', '')
    const html = renderToStaticMarkup(<Page />)
    expect(html).not.toContain('worldscan.org')
    expect(html).toContain('It doesn’t prove')
  })
})
