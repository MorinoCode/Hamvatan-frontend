import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewsDetailPage from '@/pages/NewsDetailPage/NewsDetailPage'
import { newsKeys } from '@/hooks/useNews'
import { createQueryClient } from '@/lib/queryClient'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import {
  latestNewsQuery,
  pickLatestNews,
  pickRelatedNews,
  relatedNewsQuery,
  RELATED_FETCH_LIMIT,
  RELATED_MAX_LINKS,
} from '@/lib/relatedNews'
import type { CursorPage, ListQuery, NewsItem } from '@/types'

/**
 * لینک‌سازی داخلی موضوعی در صفحهٔ خبر.
 *
 * صفحهٔ جزئیات خبر بن‌بست بود: نه «اخبار مرتبط» داشت و نه لینک موضوعی به hub
 * دسته. این تست سه چیز را قفل می‌کند:
 *   ۱) ۳ تا ۵ خبر هم‌دسته لینک می‌شوند و خبر جاری هرگز لینک نمی‌شود،
 *   ۲) برچسب دسته و سرتیتر بخش، هر دو به hub همان دسته
 *      (`/news/category/<slug>`) لینک دارند (پیوند دوطرفهٔ فهرست↔جزئیات)،
 *   ۳) SSR همان کوئری و همان کلید کش را از پیش می‌گیرد، تا لینک‌ها در HTML
 *      اولیهٔ خزنده باشند، نه فقط بعد از hydration.
 */

const { fetchNewsMock, fetchNewsItemMock, fetchNewsCategoriesMock, fetchAdsBoardMock } = vi.hoisted(
  () => ({
    fetchNewsMock: vi.fn(),
    fetchNewsItemMock: vi.fn(),
    fetchNewsCategoriesMock: vi.fn(),
    fetchAdsBoardMock: vi.fn(async () => ({})),
  }),
)

vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: fetchNewsItemMock,
  fetchNewsCategories: fetchNewsCategoriesMock,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: fetchAdsBoardMock,
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

const current: NewsItem = {
  id: 'n-current',
  slug: 'demo-work-permit-processing',
  title: 'خبر جاری دربارهٔ اقامت کاری',
  excerpt: 'لید خبر جاری',
  body: ['پاراگراف اول.', 'پاراگراف دوم.'],
  category: 'migration',
  publishedAt: '2026-11-20T09:00:00.000Z',
}

function item(index: number): NewsItem {
  return {
    id: `n-${index}`,
    slug: `related-${index}`,
    title: `خبر مرتبط شمارهٔ ${index}`,
    category: 'migration',
    publishedAt: `2026-11-${String(10 + index).padStart(2, '0')}T09:00:00.000Z`,
  }
}

function page(items: NewsItem[]): CursorPage<NewsItem> {
  return { items, limit: RELATED_FETCH_LIMIT, hasMore: false, nextCursor: null }
}

function renderDetail() {
  return render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/news/demo-work-permit-processing']}>
          <Routes>
            <Route path="/news/:slug" element={<NewsDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
}

beforeEach(() => {
  fetchNewsMock.mockReset()
  fetchNewsItemMock.mockReset()
  fetchNewsItemMock.mockResolvedValue(current)
  // برچسب دسته از فهرست دیتابیسی می‌آید، نه `NEWS_CATEGORIES`.
  fetchNewsCategoriesMock.mockReset()
  fetchNewsCategoriesMock.mockResolvedValue([{ slug: 'migration', name: 'مهاجرت و اقامت' }])
})

describe('pickRelatedNews', () => {
  it('خبر جاری را با id و slug حذف می‌کند و سقف لینک را نگه می‌دارد', () => {
    const items = [current, ...Array.from({ length: 8 }, (_, index) => item(index + 1))]
    // لینکی که با slug به خود صفحه برگردد هم حذف می‌شود، حتی اگر id فرق کند.
    items.push({ ...item(99), id: 'n-other', slug: current.slug })

    const picked = pickRelatedNews(items, current)

    expect(picked).toHaveLength(RELATED_MAX_LINKS)
    expect(picked.map((entry) => entry.slug)).not.toContain(current.slug)
    expect(picked[0]?.slug).toBe('related-1')
  })

  it('ورودی خالی یا ناموجود نتیجهٔ خالی می‌دهد', () => {
    expect(pickRelatedNews(undefined, current)).toEqual([])
    expect(pickRelatedNews([], current)).toEqual([])
  })
})

describe('صفحهٔ جزئیات خبر: اخبار مرتبط و لینک hub', () => {
  it('۳–۵ خبر هم‌دسته را لینک می‌کند و خبر جاری را نه', async () => {
    fetchNewsMock.mockResolvedValue(page([current, ...Array.from({ length: 6 }, (_, i) => item(i + 1))]))

    renderDetail()

    expect(await screen.findByRole('heading', { name: 'اخبار مرتبط' })).toBeInTheDocument()
    // سرتیتر با خود خبر می‌آید، ولی فهرست بعد از پاسخ API؛ تا آمدن اولین لینک
    // صبر می‌کنیم (وگرنه صفر لینک می‌بینیم و تست بی‌دلیل قرمز/سبز می‌شود).
    // عنوان از خود fixture خوانده می‌شود تا ارقام فارسی/لاتین دستی تکرار نشوند.
    await screen.findByText(item(1).title)

    const links = [...document.querySelectorAll('.news-detail__related-list a')]
    const hrefs = links.map((link) => link.getAttribute('href'))

    expect(links.length).toBeGreaterThanOrEqual(3)
    expect(links.length).toBeLessThanOrEqual(RELATED_MAX_LINKS)
    expect(hrefs).not.toContain(`/news/${current.slug}`)
    expect(hrefs).toContain('/news/related-1')
    expect(links[0]?.textContent).toBe(item(1).title)
  })

  it('کوئری هم‌دسته با همان پارامترهای مشترک فراخوانی می‌شود', async () => {
    fetchNewsMock.mockResolvedValue(page([item(1)]))
    renderDetail()

    await screen.findByRole('heading', { name: 'اخبار مرتبط' })

    expect(fetchNewsMock).toHaveBeenCalledWith(
      { category: 'migration', limit: RELATED_FETCH_LIMIT },
      expect.anything(),
    )
  })

  it('برچسب دسته و سرتیتر بخش هر دو به hub همان دسته لینک دارند', async () => {
    fetchNewsMock.mockResolvedValue(page([item(1)]))
    renderDetail()

    await screen.findByRole('heading', { name: 'اخبار مرتبط' })
    // بج بعد از رسیدن فهرست دسته‌ها می‌آید؛ متن آن همان نام دیتابیسی است.
    await screen.findByRole('link', { name: 'مهاجرت و اقامت' })

    const badge = document.querySelector('.news-detail__category-link')
    const hub = document.querySelector('.news-detail__related-hub')

    expect(badge?.getAttribute('href')).toBe('/news/category/migration')
    expect(hub?.getAttribute('href')).toBe('/news/category/migration')
    // متن لینک hub برچسب فارسی دسته است، نه slug.
    expect(hub?.textContent).toContain('مهاجرت')
  })
})

describe('دستهٔ کم‌جمعیت: پشتوانهٔ «تازه‌ترین اخبار»', () => {
  it('وقتی هم‌دسته کمتر از حد لازم است، لینک‌ها از تازه‌ترین خبرهای بقیه پر می‌شوند', async () => {
    const topicalPage = page([current])
    const latestPage = page([item(7), item(8), item(9), item(10)])
    fetchNewsMock.mockImplementation(async (params: ListQuery) =>
      params.category ? topicalPage : latestPage,
    )

    renderDetail()

    expect(await screen.findByRole('heading', { name: 'تازه‌ترین اخبار' })).toBeInTheDocument()
    // فهرست پشتوانه یک درخواست دوم دارد؛ تا رسیدن اولین لینکش صبر می‌کنیم.
    await screen.findByText(item(7).title)

    const hrefs = [...document.querySelectorAll('.news-detail__related-list a')].map((link) =>
      link.getAttribute('href'),
    )
    // دسته هیچ خبر دیگری ندارد، پس تا سقف ۵ لینک از فهرست تازه‌ترین اخبار می‌آید.
    expect(hrefs).toEqual(['/news/related-7', '/news/related-8', '/news/related-9', '/news/related-10'])
    expect(hrefs).not.toContain(`/news/${current.slug}`)
  })

  it('pickLatestNews خبر جاری و تکراری‌ها را حذف می‌کند', () => {
    const topical = [item(1)]
    const picked = pickLatestNews([current, item(1), item(2), item(3), item(4)], current, topical)

    expect(picked.map((entry) => entry.slug)).toEqual(['related-2', 'related-3', 'related-4'])
    expect(picked).toHaveLength(3)
    expect(picked.length).toBeLessThanOrEqual(RELATED_MAX_LINKS - topical.length)
  })
})

describe('SSR: اخبار مرتبط از پیش گرفته می‌شوند', () => {
  it('همان کلید کلاینت در کش SSR پر می‌شود (لینک‌ها در HTML اولیه)', async () => {
    const relatedPage = page([item(1), item(2), item(3)])
    fetchNewsItemMock.mockResolvedValue(current)
    fetchNewsMock.mockResolvedValue(relatedPage)

    const client = new QueryClient()
    const result = await prefetchRoute(client, '/news/demo-work-permit-processing')

    expect(result.status).toBeUndefined()
    expect(fetchNewsMock).toHaveBeenCalledWith({ category: 'migration', limit: RELATED_FETCH_LIMIT })
    expect(client.getQueryData(newsKeys.list(relatedNewsQuery('migration')))).toEqual(relatedPage)
    // دسته به‌اندازهٔ کافی خبر داشت، پس فهرست پشتوانه گرفته نمی‌شود.
    expect(fetchNewsMock).toHaveBeenCalledTimes(1)
  })

  it('با دستهٔ کم‌جمعیت، فهرست تازه‌ترین اخبار هم در SSR گرفته می‌شود', async () => {
    const topicalPage = page([current])
    const latestPage = page([item(7), item(8), item(9)])
    fetchNewsItemMock.mockResolvedValue(current)
    fetchNewsMock.mockImplementation(async (params: ListQuery) =>
      params.category ? topicalPage : latestPage,
    )

    const client = new QueryClient()
    await prefetchRoute(client, '/news/demo-work-permit-processing')

    expect(client.getQueryData(newsKeys.list(latestNewsQuery()))).toEqual(latestPage)
  })
})
