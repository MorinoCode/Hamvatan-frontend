import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToString } from 'react-dom/server'
import { fireEvent, render, screen } from '@testing-library/react'
// StaticRouter از همان بستهٔ دامنه‌ای می‌آید که صفحه‌ها هوک‌هایشان را می‌گیرند؛
// زیر vitest دو نسخهٔ CJS/ESM از `react-router` دو context جدا می‌سازند.
import { MemoryRouter, StaticRouter, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BusinessesPage from '@/pages/BusinessesPage/BusinessesPage'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import { headTagsHtml } from '../../server/head.mjs'
import type { Business, CursorPage, ListQuery } from '@/types'

// خروجی واقعی فهرست (نه فقط کامپوننت Pagination): رندر سرور با همان
// `prefetchRoute` + `renderToString` + `headTagsHtml` که `server/origin.mjs`
// استفاده می‌کند. اگر لنگر `rel="next"` از HTML اولیه بیفتد، خزنده فقط صفحهٔ
// اول را می‌بیند — همان رگرسیونی که این تست قفل می‌کند.
//
// زنجیرهٔ keyset ساختگی: صفحهٔ ۱ → c2 → c3 (صفحهٔ آخر).

const ORIGIN = 'https://hamvatan.se'

const { fetchBusinessesMock } = vi.hoisted(() => ({ fetchBusinessesMock: vi.fn() }))

vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: fetchBusinessesMock,
  fetchBusinessItem: vi.fn(),
}))
vi.mock('@/services/newsService', () => ({
  fetchNews: vi.fn(),
  fetchNewsCategories: vi.fn(async () => []),
  fetchNewsItem: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

function pageOf(cursor: string | null): CursorPage<Business> {
  const label = cursor ?? 'first'
  const next = cursor === null ? 'c2' : cursor === 'c2' ? 'c3' : null
  return {
    limit: 20,
    hasMore: next !== null,
    nextCursor: next,
    items: [
      {
        id: `b-${label}`,
        slug: `b-${label}`,
        name: `کسب‌وکار ${label}`,
        category: 'services',
      },
      {
        id: `b-${label}-2`,
        slug: `b-${label}-2`,
        name: `کسب‌وکار ${label} دوم`,
        category: 'services',
      },
    ],
  }
}

beforeEach(() => {
  fetchBusinessesMock.mockReset()
  fetchBusinessesMock.mockImplementation(({ cursor }: ListQuery = {}) =>
    Promise.resolve(pageOf(cursor ?? null)),
  )
})

function parse(html: string): Document {
  return new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html')
}

/** همان مسیر SSR واقعی: prefetch → renderToString → تگ‌های head. */
async function renderServerList(url: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const result = await prefetchRoute(queryClient, url, ORIGIN)
  const html = renderToString(
    <QueryClientProvider client={queryClient}>
      <StaticRouter location={url}>
        <BusinessesPage />
      </StaticRouter>
    </QueryClientProvider>,
  )
  const head = headTagsHtml(result, { origin: ORIGIN, url })
  return { html, head, result }
}

function nextHrefOf(html: string): string | null {
  return parse(html).querySelector('a[rel="next"]')?.getAttribute('href') ?? null
}

function canonicalOf(head: string): string | null {
  const doc = new DOMParser().parseFromString(
    `<!doctype html><html><head>${head}</head><body></body></html>`,
    'text/html',
  )
  return doc.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null
}

describe('لنگر صفحهٔ بعد در HTML رندرشدهٔ فهرست', () => {
  it('صفحهٔ اول: لنگر واقعی با cursor همان صفحهٔ بعد و canonical تمیز', async () => {
    const { html, head } = await renderServerList('/businesses')

    const doc = parse(html)
    const anchor = doc.querySelector('a[rel="next"]')
    expect(anchor).not.toBeNull()
    expect(anchor?.getAttribute('href')).toBe('/businesses?cursor=c2')
    expect(anchor?.getAttribute('aria-disabled')).toBe('false')

    // canonical همان نشانی فهرست است؛ cursor در آن نیست.
    expect(canonicalOf(head)).toBe(`${ORIGIN}/businesses`)
    expect(canonicalOf(head)).not.toContain('cursor')
  })

  it('صفحهٔ میانی: لنگر به cursor همان صفحه اشاره می‌کند، نه cursor فعلی', async () => {
    const { html, head } = await renderServerList('/businesses?cursor=c2')

    const href = nextHrefOf(html)
    expect(href).not.toBeNull()

    const parsed = new URL(href ?? '', 'http://local')
    expect(parsed.pathname).toBe('/businesses')
    expect(parsed.searchParams.get('cursor')).toBe('c3')
    // زنجیرهٔ keyset حفظ می‌شود تا «قبلی» از URL کار کند.
    expect(parsed.searchParams.get('trail')).toBe('c2')

    // canonical صفحهٔ دوم هم همان فهرست تمیز است؛ cursor/ trail نشت نمی‌کنند.
    expect(canonicalOf(head)).toBe(`${ORIGIN}/businesses`)
    expect(canonicalOf(head)).not.toContain('cursor')
    expect(canonicalOf(head)).not.toContain('trail')
  })

  it('فیلتر پایدار در canonical می‌ماند ولی cursor هنوز حذف می‌شود', async () => {
    const { html, head } = await renderServerList('/businesses?category=services&cursor=c2')

    expect(nextHrefOf(html)).toContain('cursor=c3')
    expect(canonicalOf(head)).toBe(`${ORIGIN}/businesses?category=services`)
  })

  it('صفحهٔ آخر: هیچ لنگر صفحهٔ بعدی در خروجی نیست', async () => {
    const { html, head } = await renderServerList('/businesses?cursor=c3')

    const doc = parse(html)
    // نه href دار، نه لنگر بی‌href با rel=next.
    expect(doc.querySelector('a[rel="next"]')).toBeNull()
    expect(html).not.toContain('rel="next"')

    // کنترل غیرفعال باقی می‌ماند ولی نه <a> بدون href و نه href؛ چیزی برای دنبال‌کردن ندارد.
    const disabled = doc.querySelector('[aria-disabled="true"]')
    expect(disabled).not.toBeNull()
    expect(doc.querySelector('a:not([href])')).toBeNull()
    expect(disabled?.getAttribute('href')).toBeNull()
    expect(canonicalOf(head)).toBe(`${ORIGIN}/businesses`)
  })
})

/** رندر کلاینتی همان صفحه، برای سنجش ارتقای JS به بارگذاری درجا. */
function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location">{`${location.pathname}${location.search}`}</span>
}

async function renderClientList(url: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await prefetchRoute(queryClient, url, ORIGIN)
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[url]}>
        <LocationProbe />
        <BusinessesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function currentNextHref(): string | null {
  return document.querySelector('a[rel="next"]')?.getAttribute('href') ?? null
}

describe('ارتقای لنگر به بارگذاری تدریجی با JS (صفحه‌های پیاپی)', () => {
  it('کلیک روی لنگر بدون ناوبری سند، صفحهٔ بعد را درجا می‌آورد و لنگر بعدی را می‌سازد', async () => {
    const documentPathBefore = window.location.href
    const view = await renderClientList('/businesses')
    await screen.findByText('کسب‌وکار first')

    expect(currentNextHref()).toBe('/businesses?cursor=c2')
    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))

    // همان سند، بدون رفرش/ناوبری مرورگر.
    await screen.findByText('کسب‌وکار c2')
    expect(window.location.href).toBe(documentPathBefore)
    expect(screen.getByTestId('location').textContent).toBe('/businesses?cursor=c2')

    // صفحهٔ دوم هم لنگر واقعی خودش را دارد (ارتقا فقط بار اول نیست).
    const secondHref = new URL(currentNextHref() ?? '', 'http://local')
    expect(secondHref.searchParams.get('cursor')).toBe('c3')
    expect(secondHref.searchParams.get('trail')).toBe('c2')

    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))
    await screen.findByText('کسب‌وکار c3')
    expect(screen.getByTestId('location').textContent).toBe('/businesses?cursor=c3&trail=c2')

    // صفحهٔ آخر: لنگر صفحهٔ بعد دیگر وجود ندارد.
    expect(document.querySelector('a[rel="next"]')).not.toBeInTheDocument()
    view.unmount()
  })
})
