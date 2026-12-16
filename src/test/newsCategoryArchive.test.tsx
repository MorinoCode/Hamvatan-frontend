import { StrictMode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewsPage from '@/pages/NewsPage/NewsPage'
import { ROUTE_PATTERNS, ROUTES } from '@/config/routes'
import { NEWS_CATEGORIES } from '@/constants/categories'
import { createQueryClient } from '@/lib/queryClient'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import { newsCategoryIntro } from '@/lib/newsCategoryIntro'
import type { CursorPage, ListQuery, NewsItem } from '@/types'

/**
 * آرشیو دسته با نشانی مسیرمحور (`/news/category/<slug>`).
 *
 * سه چیز قفل می‌شود:
 *   ۱) هر دسته یک نشانی پایدار و ایندکس‌پذیر دارد و SSR با همان کلید کلاینت
 *      (`useNewsList`) پیش‌واکشی می‌کند — بدون دو بار درخواست،
 *   ۲) نشانی قدیمی `?category=` با ۳۰۱ دائمی به همان مسیر می‌رود (یک canonical،
 *      نه دو نشانی برای یک محتوا)، و بقیهٔ فیلترها (`q`) حفظ می‌شوند،
 *   ۳) بالای هر آرشیو چند پاراگراف معرفی انسانی هست (نه متن کلیدواژه‌ای) و
 *      چیپ‌های دسته لینک واقعی‌اند، نه دکمه.
 */

const { fetchNewsMock, fetchNewsCategoriesMock, fetchAdsBoardMock } = vi.hoisted(() => ({
  fetchNewsMock: vi.fn(),
  fetchNewsCategoriesMock: vi.fn(),
  fetchAdsBoardMock: vi.fn(async () => ({})),
}))

vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: vi.fn(),
  fetchNewsCategories: fetchNewsCategoriesMock,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: fetchAdsBoardMock,
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

const item: NewsItem = {
  id: 'n-1',
  slug: 'demo-work-permit-processing',
  title: 'خبر مهاجرت',
  category: 'migration',
  publishedAt: '2026-11-20T09:00:00.000Z',
}

function page(items: NewsItem[]): CursorPage<NewsItem> {
  return { items, limit: 20, hasMore: false, nextCursor: null }
}

/** نشانی فعلی مرورگر را برای سنجش ریدایرکت کلاینتی نشان می‌دهد. */
function LocationProbe() {
  const { pathname, search } = useLocation()
  return <span data-testid="location">{pathname + search}</span>
}

function renderAt(entry: string) {
  return render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={[entry]}>
          <LocationProbe />
          <Routes>
            <Route path={ROUTE_PATTERNS.news} element={<NewsPage />} />
            <Route path={ROUTE_PATTERNS.newsCategory} element={<NewsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
}

// همان مجموعه‌ای که بخش `news-categories` نقشهٔ سایت برمی‌گرداند؛ نام نمایشی هم
// از همین داده می‌آید، نه از فهرست ثابت. `does-not-exist` و دستهٔ بی‌خبر
// (`guides`) عمداً نیستند.
const sitemapCategories = [
  { slug: 'migration', name: 'مهاجرت و اقامت' },
  { slug: 'rules', name: 'قوانین و مقررات' },
  { slug: 'economy', name: 'اقتصاد و بازار کار' },
]

beforeEach(() => {
  fetchNewsMock.mockReset()
  fetchNewsMock.mockResolvedValue(page([item]))
  fetchNewsCategoriesMock.mockReset()
  fetchNewsCategoriesMock.mockResolvedValue(sitemapCategories)
})

describe('ROUTES.news', () => {
  it('دسته را به مسیر آرشیو می‌برد، نه query string', () => {
    expect(ROUTES.news()).toBe('/news')
    expect(ROUTES.news('migration')).toBe('/news/category/migration')
  })
})

describe('معرفی انسانی دسته', () => {
  it('هر دستهٔ خبر پاراگراف معرفی دارد و دستهٔ ناشناخته نه', () => {
    for (const category of NEWS_CATEGORIES) {
      const paragraphs = newsCategoryIntro(category.slug)
      expect(paragraphs, category.slug).toBeTruthy()
      expect(paragraphs!.length).toBeGreaterThanOrEqual(2)
      // پاراگراف واقعی است، نه تکرار برچسب دسته.
      expect(paragraphs!.join(' ').length).toBeGreaterThan(200)
    }
    expect(newsCategoryIntro('does-not-exist')).toBeNull()
    expect(newsCategoryIntro('')).toBeNull()
  })
})

describe('آرشیو دسته در مرورگر', () => {
  it('عنوان، معرفی و لینک‌های دسته را نشان می‌دهد و همان کوئری را می‌فرستد', async () => {
    renderAt('/news/category/migration')

    expect(await screen.findByRole('heading', { level: 1, name: 'اخبار مهاجرت و اقامت' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'این دسته چه خبرهایی را پوشش می‌دهد؟' })).toBeInTheDocument()
    // کارت بعد از پاسخ سرویس می‌آید؛ سرتیترها با خود صفحه می‌آیند.
    expect(await screen.findByText('خبر مهاجرت')).toBeInTheDocument()

    const params = fetchNewsMock.mock.calls[0]?.[0] as ListQuery
    expect(params).toEqual({ category: 'migration', limit: 20, cursor: undefined, q: undefined })

    // گزینه‌های منوی دسته لینک واقعی‌اند: از همه به آرشیو، از هر دسته به مسیر خودش.
    const links = [...document.querySelectorAll('.filter-dropdown__menu a')].map((link) => link.getAttribute('href'))
    expect(links[0]).toBe('/news')
    expect(links).toContain('/news/category/rules')
  })

  it('نشانی قدیمی ?category= را با replace به مسیر آرشیو می‌برد و q را نگه می‌دارد', async () => {
    renderAt('/news?category=migration&q=%D8%A7%D8%AC%D8%A7%D8%B2%D9%87')

    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toBe(
        '/news/category/migration?q=%D8%A7%D8%AC%D8%A7%D8%B2%D9%87',
      )
    })
  })
})

describe('SSR آرشیو دسته', () => {
  it('با همان کلید کلاینت پیش‌واکشی می‌کند و canonical همان مسیر است', async () => {
    const client = createQueryClient()
    const result = await prefetchRoute(client, '/news/category/migration')

    expect(result.status).toBeUndefined()
    expect(result.canonicalPath).toBe('/news/category/migration')
    expect(result.meta.title).toBe('اخبار مهاجرت و اقامت')
    expect(fetchNewsMock).toHaveBeenCalledWith({ category: 'migration', limit: 20 })
  })

  it('دستهٔ ناشناخته ۴۰۴ است و canonical ندارد', async () => {
    const client = createQueryClient()
    const result = await prefetchRoute(client, '/news/category/does-not-exist')

    expect(result.status).toBe(404)
    expect(result.canonicalPath).toBeNull()
    expect(result.noindex).toBe(true)
    // صفحهٔ محتوایی نیست: حتی یک درخواست فهرست هم فرستاده نمی‌شود.
    expect(fetchNewsMock).not.toHaveBeenCalled()
  })

  it('دستهٔ بی‌خبر (در نقشه هم نیست) همان ۴۰۴ را می‌گیرد', async () => {
    const client = createQueryClient()
    const result = await prefetchRoute(client, '/news/category/guides')

    expect(result.status).toBe(404)
    expect(result.canonicalPath).toBeNull()
    expect(result.noindex).toBe(true)
  })

  it('دستهٔ فقط‌دیتابیسی با نام همان داده ۲۰۰ می‌شود', async () => {
    fetchNewsCategoriesMock.mockResolvedValue([
      ...sitemapCategories,
      { slug: 'db-only', name: 'دستهٔ تازه از دیتابیس' },
    ])
    const client = createQueryClient()
    const result = await prefetchRoute(client, '/news/category/db-only')

    expect(result.status).toBeUndefined()
    expect(result.canonicalPath).toBe('/news/category/db-only')
    expect(result.meta.title).toBe('اخبار دستهٔ تازه از دیتابیس')
    expect(fetchNewsMock).toHaveBeenCalledWith({ category: 'db-only', limit: 20 })
  })

  it('هر دستهٔ نقشه دقیقاً یک آرشیو ۲۰۰ دارد (قرارداد نقشه↔صفحه)', async () => {
    for (const category of sitemapCategories) {
      const client = createQueryClient()
      const result = await prefetchRoute(client, `/news/category/${category.slug}`)

      expect(result.status, category.slug).toBeUndefined()
      expect(result.canonicalPath).toBe(`/news/category/${category.slug}`)
      expect(result.meta.title).toBe(`اخبار ${category.name}`)
    }
  })

  it('نشانی قدیمی ?category= با ۳۰۱ دائمی به مسیر آرشیو می‌رود', async () => {
    const client = createQueryClient()
    const result = await prefetchRoute(client, '/news?category=migration&q=%D8%A7%D8%AC%D8%A7%D8%B2%D9%87&cursor=abc')

    expect(result.redirect).toBe('/news/category/migration?q=%D8%A7%D8%AC%D8%A7%D8%B2%D9%87')
    expect(result.redirectStatus).toBe(301)
  })

  it('دستهٔ نامعتبر در query به فهرست کامل برمی‌گردد (نه ۴۰۴)', async () => {
    const client = createQueryClient()
    const result = await prefetchRoute(client, '/news?category=bogus')

    expect(result.redirect).toBe('/news')
    expect(result.redirectStatus).toBe(301)
  })
})
