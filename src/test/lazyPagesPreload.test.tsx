import { render, screen, waitFor } from '@testing-library/react'
import { Suspense } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGES, lazyPage, preloadRoute } from '@/config/pages'

function Hello(props: { name?: string }) {
  return <p>hello {props.name ?? 'nobody'}</p>
}

const callPage = (page: unknown) => (page as () => unknown)()

describe('lazyPage', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('suspends until the chunk loads, then renders the module default with props', async () => {
    const loader = vi.fn().mockResolvedValue({ default: Hello })
    const { component: Page } = lazyPage(loader)
    const Any = Page as unknown as React.ComponentType<{ name: string }>
    render(
      <Suspense fallback={<p>loading</p>}>
        <Any name="Ali" />
      </Suspense>,
    )
    expect(screen.getByText('loading')).toBeInTheDocument()
    expect(await screen.findByText('hello Ali')).toBeInTheDocument()
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it('load() shares one in-flight request and renders synchronously once loaded', async () => {
    const loader = vi.fn().mockResolvedValue({ default: Hello })
    const { component: Page, load } = lazyPage(loader)
    const first = load()
    expect(load()).toBe(first)
    await first
    expect(loader).toHaveBeenCalledTimes(1)
    render(
      <Suspense fallback={<p>loading</p>}>
        <Page />
      </Suspense>,
    )
    expect(screen.getByText('hello nobody')).toBeInTheDocument()
    expect(screen.queryByText('loading')).not.toBeInTheDocument()
  })

  it('a failed load can be retried and reloads the page once for a chunk error', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('chunk 404'))
      .mockResolvedValueOnce({ default: Hello })
    const { component: Page, load } = lazyPage(loader)

    await expect(load()).rejects.toThrow('chunk 404')
    // Rendering after the failure triggers a one-time full reload and then retries loading.
    let thrown: unknown
    try {
      callPage(Page)
    } catch (e) {
      thrown = e
    }
    expect(reload).toHaveBeenCalledTimes(1)
    expect(window.sessionStorage.getItem('chunk-reload-at')).not.toBeNull()
    expect(thrown).toBeInstanceOf(Promise) // falls through to suspend on a fresh load
    await thrown
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('rethrows the chunk error when a reload already happened less than 10s ago', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    window.sessionStorage.setItem('chunk-reload-at', String(Date.now() - 1000))
    const { component: Page, load } = lazyPage(() => Promise.reject(new Error('still broken')))
    await expect(load()).rejects.toThrow('still broken')
    expect(() => callPage(Page)).toThrow('still broken')
    expect(reload).not.toHaveBeenCalled()
  })

  it('reloads again when the last reload was more than 10s ago', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    window.sessionStorage.setItem('chunk-reload-at', String(Date.now() - 60_000))
    const { component: Page, load } = lazyPage(() => Promise.reject(new Error('x')))
    await expect(load()).rejects.toThrow('x')
    let suspended: unknown
    try {
      callPage(Page)
    } catch (e) {
      suspended = e
    }
    expect(reload).toHaveBeenCalledTimes(1)
    await expect(suspended).rejects.toThrow('x') // retry load starts fresh and fails again
  })

  it('rethrows the error directly when there is no window (server rendering)', async () => {
    const { component: Page, load } = lazyPage(() => Promise.reject(new Error('ssr')))
    await expect(load()).rejects.toThrow('ssr')
    vi.stubGlobal('window', undefined)
    expect(() => callPage(Page)).toThrow('ssr')
  })
})

describe('preloadRoute', () => {
  const originals = new Map<string, unknown>()
  const spies = new Map<string, ReturnType<typeof vi.fn>>()

  beforeEach(() => {
    for (const [name, entry] of Object.entries(PAGES)) {
      originals.set(name, entry.load)
      const spy = vi.fn().mockResolvedValue(name)
      spies.set(name, spy)
      entry.load = spy as unknown as typeof entry.load
    }
  })
  afterEach(() => {
    for (const [name, entry] of Object.entries(PAGES)) entry.load = originals.get(name) as typeof entry.load
  })

  it.each([
    ['/', 'home'],
    ['/news', 'news'],
    ['/news/', 'news'],
    ['/news/category/politics', 'news'],
    ['/news/some-slug', 'newsDetail'],
    ['/news/some-slug/sv', 'newsDetail'],
    ['/jobs', 'jobs'],
    ['/jobs/some-job', 'jobDetail'],
    ['/jobs/stockholm/it', 'jobCity'],
    ['/classifieds', 'classifieds'],
    ['/classifieds/car', 'classifiedDetail'],
    ['/businesses', 'businesses'],
    ['/businesses/shop', 'businessDetail'],
    ['/businesses/stockholm/food', 'businessCity'],
    ['/post-ad', 'postAd'],
    ['/post-ad/status/job/tok', 'listingStatus'],
    ['/post-ad/status/job', 'listingStatus'],
    ['/alerts/tok', 'alertManage'],
    ['/advertise', 'advertise'],
    ['/advertise/status', 'advertiseStatus'],
    ['/advertise/status/tok', 'advertiseStatus'],
    ['/login', 'login'],
    ['/signup', 'signup'],
    ['/forgot-password', 'forgotPassword'],
    ['/reset-password', 'resetPassword'],
    ['/reset-password/tok', 'resetPassword'],
    ['/verify-email', 'verifyEmail'],
    ['/verify-email/tok', 'verifyEmail'],
    ['/account', 'account'],
    ['/nope/never', 'notFound'],
    ['/jobs/a/b/c', 'notFound'],
  ])('%s loads only the %s chunk', async (path, name) => {
    await expect(preloadRoute(path)).resolves.toBe(name)
    const called = [...spies.entries()].filter(([, s]) => s.mock.calls.length > 0).map(([n]) => n)
    expect(called).toEqual([name])
  })
})

describe('PAGES loaders', () => {
  it('every entry points at a real chunk with a default export', async () => {
    // Importing real page modules verifies the dynamic import specifiers resolve.
    await waitFor(async () => {
      const mods = await Promise.all(Object.values(PAGES).map((p) => p.load()))
      for (const m of mods) expect(typeof (m as { default: unknown }).default).toBe('function')
    }, { timeout: 60_000 })
  }, 90_000)
})
