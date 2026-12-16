import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { useUiStore } from '@/store/uiStore'
import { PAGES, lazyPage, preloadRoute } from '@/config/pages'
import { createQueryClient } from '@/lib/queryClient'

describe('ROUTES', () => {
  it('همهٔ سازنده‌ها را با و بدون آرگومان می‌سازد', () => {
    expect(ROUTES.home).toBe('/')
    expect(ROUTES.news()).toBe('/news')
    expect(ROUTES.news('iran')).toBe('/news/category/iran')
    expect(ROUTES.newsDetail()).toBe('/news/')
    expect(ROUTES.newsDetail('a b')).toBe('/news/a%20b')
    expect(ROUTES.newsDetailSv('x')).toBe('/news/x/sv')
    expect(ROUTES.jobs()).toBe('/jobs')
    expect(ROUTES.jobs('it')).toBe('/jobs?category=it')
    expect(ROUTES.jobCity()).toBe('/jobs//')
    expect(ROUTES.jobCity('stockholm', 'it')).toBe('/jobs/stockholm/it')
    expect(ROUTES.jobDetail()).toBe('/jobs/')
    expect(ROUTES.classifieds()).toBe('/classifieds')
    expect(ROUTES.classifieds('market')).toBe('/classifieds?category=market')
    expect(ROUTES.classifiedDetail('x')).toBe('/classifieds/x')
    expect(ROUTES.businesses()).toBe('/businesses')
    expect(ROUTES.businesses('food')).toBe('/businesses?category=food')
    expect(ROUTES.businessCity('malmo', 'food')).toBe('/businesses/malmo/food')
    expect(ROUTES.businessDetail('z')).toBe('/businesses/z')
    expect(ROUTES.listingStatus('job')).toBe('/post-ad/status/job/')
    expect(ROUTES.listingStatus('job', 't k')).toBe('/post-ad/status/job/t%20k')
    expect(ROUTES.alertManage('t')).toBe('/alerts/t')
    expect(ROUTES.advertise).toBe('/advertise')
    expect(ROUTES.advertiseStatus('t')).toBe('/advertise/status/t')
    expect(ROUTE_PATTERNS.newsCategory).toBe('/news/category/:category')
  })
})

describe('uiStore', () => {
  afterEach(() => {
    useUiStore.setState({ isMobileMenuOpen: false })
  })

  it('منوی موبایل را باز، بسته و جابه‌جا می‌کند', () => {
    expect(useUiStore.getState().isMobileMenuOpen).toBe(false)
    useUiStore.getState().openMobileMenu()
    expect(useUiStore.getState().isMobileMenuOpen).toBe(true)
    useUiStore.getState().toggleMobileMenu()
    expect(useUiStore.getState().isMobileMenuOpen).toBe(false)
    useUiStore.getState().toggleMobileMenu()
    expect(useUiStore.getState().isMobileMenuOpen).toBe(true)
    useUiStore.getState().closeMobileMenu()
    expect(useUiStore.getState().isMobileMenuOpen).toBe(false)
  })
})

describe('lazyPage و preloadRoute', () => {
  it('چانک تازه با Suspense معلق می‌شود و بعد همگام رندر می‌شود', async () => {
    const load = vi.fn(async () => ({ default: () => <p>صفحهٔ تازه</p> }))
    const entry = lazyPage(load)
    function Harness() {
      return <entry.component />
    }

    expect(() => (entry.component as (props: Record<string, unknown>) => unknown)({})).toThrow()
    await entry.load()
    render(<Harness />)
    expect(screen.getByText('صفحهٔ تازه')).toBeInTheDocument()
    // بارگذاری دوباره همان promise را می‌دهد (بدون درخواست تکراری).
    const first = entry.load()
    expect(entry.load()).toBe(first)
  })

  it('اگر چانک یک‌بار نیاید، promise ردشده نمی‌ماند و تلاش بعدی دوباره بارگذاری می‌کند', async () => {
    const load = vi
      .fn<() => Promise<{ default: () => React.JSX.Element }>>()
      .mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module'))
      .mockResolvedValue({ default: () => <p>صفحهٔ بعد از خطا</p> })
    const entry = lazyPage(load)
    await expect(entry.load()).rejects.toThrow('Failed to fetch')
    await entry.load()
    expect(load).toHaveBeenCalledTimes(2)
    render(<entry.component />)
    expect(screen.getByText('صفحهٔ بعد از خطا')).toBeInTheDocument()
  })

  it('همهٔ الگوهای مسیر چانک درست را بارگذاری می‌کنند و مسیر ناشناخته ۴۰۴ است', async () => {
    const paths = [
      '/',
      '/news',
      '/news/category/iran',
      '/news/slug/sv',
      '/news/slug',
      '/jobs',
      '/jobs/stockholm/it',
      '/jobs/slug',
      '/classifieds',
      '/classifieds/slug',
      '/businesses',
      '/businesses/stockholm/services',
      '/businesses/slug',
      '/post-ad/status/job/t',
      '/alerts/t',
      '/advertise/status/t',
      '/advertise',
    ]
    for (const path of paths) await expect(preloadRoute(path)).resolves.toBeTruthy()
    const notFound = await preloadRoute('/no-such-page')
    expect(notFound).toBe(await PAGES.notFound.load())
  })
})

describe('App', () => {
  it('صفحهٔ اصلی را در مسیر / رندر می‌کند', async () => {
    await preloadRoute('/')
    const App = (await import('@/App')).default
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getByRole('heading', { name: /کسب‌وکار ایرانیان سوئد/ })).toBeInTheDocument()
  })

  it('مسیر ناشناخته صفحهٔ ۴۰۴ را نشان می‌دهد', async () => {
    await preloadRoute('/missing')
    const App = (await import('@/App')).default
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/missing']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText(/پیدا نشد/)).toBeInTheDocument()
  })
})

describe('entry-server', () => {
  it('HTML، وضعیت کش و متای مسیر را برمی‌گرداند', async () => {
    vi.resetModules()
    const prefetchRoute = vi.fn(async () => ({
      meta: { title: 'صفحه', description: 'توضیح' },
      jsonLd: [{ '@type': 'Thing' }],
      status: 200,
      canonicalPath: '/',
      locale: 'fa' as const,
      alternates: [],
      noindex: false,
    }))
    vi.doMock('@/lib/ssrPrefetch', () => ({ prefetchRoute }))
    const { render: renderPage } = await import('@/entry-server')
    const result = await renderPage('/', 'https://api.example', 'https://site.example')
    expect(result.html).toContain('<div')
    expect(JSON.parse(result.state)).toHaveProperty('queries')
    expect(result.meta.title).toBe('صفحه')
    expect(result.renderMs).toBeGreaterThanOrEqual(0)
    expect(prefetchRoute).toHaveBeenCalledWith(expect.anything(), '/', 'https://site.example')

    // بدون آدرس پایه هم رندر کامل می‌شود (مسیر مرورگر نسبی).
    const withoutBase = await renderPage('/')
    expect(withoutBase.html).toContain('<div')
    vi.doUnmock('@/lib/ssrPrefetch')
  })
})
