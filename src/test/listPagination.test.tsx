import { StrictMode, type ReactNode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BusinessesPage from '@/pages/BusinessesPage/BusinessesPage'
import NewsPage from '@/pages/NewsPage/NewsPage'
import { ROUTE_PATTERNS } from '@/config/routes'
import { businessKeys } from '@/hooks/useBusinesses'
import { newsKeys } from '@/hooks/useNews'
import { createQueryClient } from '@/lib/queryClient'
import type { Business, CursorPage, ListQuery, NewsItem } from '@/types'

// ---------- سرویس‌های mock (لایهٔ شبکه، نه هوک/صفحه) -------------------------
// فقط خود سرویس‌ها جعل می‌شوند؛ کش، هوک‌ها، prefetch و رندر واقعی‌اند.

const { fetchNewsMock, fetchBusinessesMock } = vi.hoisted(() => ({
  fetchNewsMock: vi.fn(),
  fetchBusinessesMock: vi.fn(),
}))

vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: fetchBusinessesMock,
  fetchBusinessItem: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

// ---------- دادهٔ ساختگی و صفحه‌های معلق ------------------------------------

// cursorها بین دسته‌ها مشترک‌اند: کلید کش را دسته می‌سازد، نه رشتهٔ cursor.
type Cursor = 'c2' | 'c3'

function pageNumber(cursor: string | null): number {
  return cursor === null ? 1 : cursor === 'c2' ? 3 : 5
}

function newsPage(category: string, cursor: string | null): CursorPage<NewsItem> {
  const start = pageNumber(cursor)
  const items: NewsItem[] = (cursor === 'c3' ? [0] : [0, 1]).map((offset) => ({
    id: `${category}-${start + offset}`,
    slug: `${category}-${start + offset}`,
    title: `${category}#${start + offset}`,
    excerpt: 'خلاصه خبر',
    category: 'migration',
    publishedAt: '2026-02-01T00:00:00.000Z',
  }))
  const next: Cursor | null = cursor === null ? 'c2' : cursor === 'c2' ? 'c3' : null
  return { items, limit: 20, hasMore: next !== null, nextCursor: next }
}

function businessesPage(category: string, cursor: string | null): CursorPage<Business> {
  const start = pageNumber(cursor)
  const items: Business[] = (cursor === 'c3' ? [0] : [0, 1]).map((offset) => ({
    id: `${category}-${start + offset}`,
    slug: `${category}-${start + offset}`,
    name: `business ${category}#${start + offset}`,
    category,
    categoryLabel: '',
  }))
  const next: Cursor | null = cursor === null ? 'c2' : cursor === 'c2' ? 'c3' : null
  return { items, limit: 20, hasMore: next !== null, nextCursor: next }
}

// هر کلید می‌تواند معلق بماند تا «در حال بارگذاری» را واقعاً ببینیم.
const gates = new Map<string, () => void>()

function hold(key: string) {
  gates.set(key, () => {})
}

function release(key: string) {
  const resolve = gates.get(key)
  gates.delete(key)
  resolve?.()
}

function gated<T>(key: string, value: T): Promise<T> {
  if (!gates.has(key)) return Promise.resolve(value)
  return new Promise<T>((resolve) => {
    gates.set(key, () => {
      gates.delete(key)
      resolve(value)
    })
  })
}

beforeEach(() => {
  gates.clear()
  fetchNewsMock.mockReset()
  fetchNewsMock.mockImplementation(({ category, cursor }: ListQuery = {}) =>
    gated(`${category ?? 'all'}|${cursor ?? 'first'}`, newsPage(category ?? 'all', cursor ?? null)),
  )
  fetchBusinessesMock.mockReset()
  fetchBusinessesMock.mockImplementation(({ category, cursor }: ListQuery = {}) =>
    gated(
      `biz|${category ?? 'all'}|${cursor ?? 'first'}`,
      businessesPage(category ?? 'all', cursor ?? null),
    ),
  )
})

afterEach(() => {
  gates.clear()
})

// ---------- چیدمان واقعی برنامه: StrictMode + QueryClient + Router ---------

function Providers({
  client,
  entry,
  children,
}: {
  client: QueryClient
  entry: string
  children: ReactNode
}) {
  return (
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>
      </QueryClientProvider>
    </StrictMode>
  )
}

function renderPage(ui: ReactNode, client: QueryClient, entry: string) {
  // صفحه‌ها از مسیر واقعی رندر می‌شوند تا ناوبری به آرشیو دسته
  // (`/news/category/<slug>`) همان پارامتر مسیر را به کامپوننت برساند؛ بدون
  // این، کلیک روی چیپ دسته فقط نشانی مرورگر را عوض می‌کرد.
  const element = (children: ReactNode) => (
    <Providers client={client} entry={entry}>
      <Routes>
        <Route path={ROUTE_PATTERNS.news} element={<>{children}</>} />
        <Route path={ROUTE_PATTERNS.newsCategory} element={<>{children}</>} />
        <Route path={ROUTE_PATTERNS.businesses} element={<>{children}</>} />
        <Route path="*" element={<>{children}</>} />
      </Routes>
    </Providers>
  )
  const view = render(element(ui))
  return {
    container: view.container,
    // رندر دوباره بدون تغییر پارامترها؛ نباید prefetch تازه بسازد.
    rerender: () => view.rerender(element(ui)),
  }
}

// لودر تمام‌صفحه را با متن خودش می‌شناسیم: ناحیهٔ status نوار صفحه‌بندی هم
// role="status" دارد و نباید با «لودر تمام‌صفحه» اشتباه شود.
const pageLoader = () => screen.queryByText(/در حال دریافت/)
const grid = (container: HTMLElement) => container.querySelector('.card-grid')

function callsWithCursor(cursor: string): ListQuery[] {
  return (fetchNewsMock.mock.calls as [ListQuery][])
    .map(([params]) => params)
    .filter((params) => params.cursor === cursor)
}

describe('فهرست اخبار — تغییر صفحه/دسته با کش قبلی', () => {
  it('هنگام تغییر دسته، کارت‌های دستهٔ قبلی می‌مانند و گرید busy می‌شود', async () => {
    const client = createQueryClient()
    hold('migration|first')
    const view = renderPage(<NewsPage />, client, '/news')

    await screen.findByText('all#1')

    // دسته‌ها در منوی کشویی‌اند: اول منو باز می‌شود.
    fireEvent.click(screen.getByRole('button', { name: /دسته‌های خبر/ }))
    fireEvent.click(screen.getByRole('link', { name: 'مهاجرت و اقامت' }))

    // پاسخ دستهٔ تازه هنوز نرسیده: همان کارت‌ها هستند، لودر تمام‌صفحه نیست.
    expect(pageLoader()).not.toBeInTheDocument()
    expect(screen.getByText('all#1')).toBeInTheDocument()
    expect(screen.queryByText('migration#1')).not.toBeInTheDocument()
    const busy = grid(view.container)
    expect(busy).toBeInTheDocument()
    expect(busy?.classList.contains('is-refreshing')).toBe(true)
    expect(busy?.getAttribute('aria-busy')).toBe('true')

    release('migration|first')

    await screen.findByText('migration#1')
    expect(screen.queryByText('all#1')).not.toBeInTheDocument()
    expect(grid(view.container)?.classList.contains('is-refreshing')).toBe(false)
    expect(grid(view.container)?.getAttribute('aria-busy')).toBe('false')
  })

  it('صفحهٔ بعد در همان کلیدی که فهرست می‌خواند prefetch می‌شود و فقط یک بار', async () => {
    const client = createQueryClient()
    const view = renderPage(<NewsPage />, client, '/news')

    await screen.findByText('all#1')

    const nextKey = newsKeys.list({ limit: 20, cursor: 'c2' })
    await waitFor(() => expect(client.getQueryData(nextKey)).toBeTruthy())
    expect(client.getQueryData<CursorPage<NewsItem>>(nextKey)?.items[0]?.title).toBe('all#3')

    // یک درخواست صفحهٔ اول + دقیقاً یک prefetch؛ رندر دوباره تکرارش نمی‌کند.
    expect(fetchNewsMock.mock.calls.length).toBe(2)
    expect(callsWithCursor('c2').length).toBe(1)
    view.rerender()
    expect(fetchNewsMock.mock.calls.length).toBe(2)

    // کلیک «بعدی» از همان کش پاسخ می‌گیرد: بدون لودر و بدون درخواست تازه.
    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))
    await screen.findByText('all#3')
    expect(pageLoader()).not.toBeInTheDocument()
    expect(callsWithCursor('c2').length).toBe(1)
    // تنها درخواست تازه، prefetch صفحهٔ سوم است.
    expect(callsWithCursor('c3').length).toBe(1)
  })

  it('صفحهٔ آخر prefetch نمی‌کند و دوباره درخواست نمی‌زند', async () => {
    const client = createQueryClient()
    const view = renderPage(<NewsPage />, client, '/news')

    await screen.findByText('all#1')
    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))
    await screen.findByText('all#3')
    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))
    await screen.findByText('all#5')

    expect(pageLoader()).not.toBeInTheDocument()
    const params = (fetchNewsMock.mock.calls as [ListQuery][]).map(([value]) => value)
    expect(params.map((value) => value.cursor ?? 'first')).toEqual(['first', 'c2', 'c3'])

    // صفحهٔ آخر nextCursor ندارد؛ رندر/توقف نباید درخواست تازه بسازد.
    await new Promise((resolve) => setTimeout(resolve, 50))
    view.rerender()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(fetchNewsMock.mock.calls.length).toBe(3)
  })

  it('prefetch ناموفق فهرست را خراب نمی‌کند و در حلقه نمی‌افتد', async () => {
    const client = createQueryClient()
    // سیاست واقعی یک retry دارد؛ اینجا عمداً صفر تا «حلقه» قابل مشاهده باشد.
    client.setDefaultOptions({
      queries: { ...client.getDefaultOptions().queries, retry: 0 },
    })
    fetchNewsMock.mockImplementation(({ category, cursor }: ListQuery = {}) => {
      if (cursor === 'c2') return Promise.reject(new Error('boom'))
      return Promise.resolve(newsPage(category ?? 'all', cursor ?? null))
    })

    const view = renderPage(<NewsPage />, client, '/news')
    await screen.findByText('all#1')

    await waitFor(() => expect(callsWithCursor('c2').length).toBe(1))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(callsWithCursor('c2').length).toBe(1)
    expect(screen.getByText('all#1')).toBeInTheDocument()
    expect(pageLoader()).not.toBeInTheDocument()

    view.rerender()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(callsWithCursor('c2').length).toBe(1)
  })

  it('برگشت به دسته‌ای که صفحهٔ اولش کش شده، صفحهٔ بعدش را هم prefetch می‌کند', async () => {
    const client = createQueryClient()
    renderPage(<NewsPage />, client, '/news')

    await screen.findByText('all#1')

    // صفحهٔ اول «مهاجرت» از قبل دیده شده است؛ تغییر دسته بدون placeholder انجام می‌شود
    // و cursor صفحهٔ بعد همان cursor دستهٔ قبلی است؛ کلید تازه باید prefetch شود.
    client.setQueryData(newsKeys.list({ category: 'migration', limit: 20 }), newsPage('migration', null))
    // دسته‌ها در منوی کشویی‌اند: اول منو باز می‌شود.
    fireEvent.click(screen.getByRole('button', { name: /دسته‌های خبر/ }))
    fireEvent.click(screen.getByRole('link', { name: 'مهاجرت و اقامت' }))

    await screen.findByText('migration#1')
    await waitFor(() =>
      expect(
        client.getQueryData(newsKeys.list({ category: 'migration', limit: 20, cursor: 'c2' })),
      ).toBeTruthy(),
    )
    expect(screen.getByText('migration#1')).toBeInTheDocument()
  })
})

describe('فهرست کسب‌وکارها — تغییر صفحه در حالی که صفحهٔ بعد هنوز می‌آید', () => {
  it('کارت‌های صفحهٔ قبل می‌مانند، گرید busy است و درخواست تکراری ساخته نمی‌شود', async () => {
    const client = createQueryClient()
    // prefetch صفحهٔ دوم معلق می‌ماند تا کلیک در همان بازه رخ دهد.
    hold('biz|all|c2')
    const view = renderPage(<BusinessesPage />, client, '/businesses')

    await screen.findByText('business all#1')

    const nextKey = businessKeys.list({ limit: 20, cursor: 'c2' })
    expect(client.getQueryData(nextKey)).toBeUndefined()
    const prefetchCalls = () =>
      (fetchBusinessesMock.mock.calls as [ListQuery][])
        .map(([params]) => params)
        .filter((params) => params.cursor === 'c2')
    expect(prefetchCalls().length).toBe(1)

    fireEvent.click(screen.getByRole('link', { name: 'بعدی' }))

    // هنوز پاسخ نیامده: لودر تمام‌صفحه نه، کارت‌های قبلی بله، گرید busy.
    expect(pageLoader()).not.toBeInTheDocument()
    expect(screen.getByText('business all#1')).toBeInTheDocument()
    const busy = grid(view.container)
    expect(busy?.classList.contains('is-refreshing')).toBe(true)
    expect(busy?.getAttribute('aria-busy')).toBe('true')
    // درخواست صفحهٔ بعد با prefetch در جریان dedupe شده است.
    expect(prefetchCalls().length).toBe(1)

    release('biz|all|c2')

    await screen.findByText('business all#3')
    expect(client.getQueryData(nextKey)).toBeTruthy()
    expect(screen.queryByText('business all#1')).not.toBeInTheDocument()
    expect(grid(view.container)?.classList.contains('is-refreshing')).toBe(false)
    expect(prefetchCalls().length).toBe(1)
  })
})
