import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Footer from '@/components/Footer/Footer'
import { NEWS_CATEGORIES } from '@/constants/categories'
import { ROUTES, ROUTE_PATTERNS } from '@/config/routes'
import { newsKeys } from '@/hooks/useNews'
import { createQueryClient } from '@/lib/queryClient'
import { prefetchRoute } from '@/lib/ssrPrefetch'
import NewsPage from '@/pages/NewsPage/NewsPage'
import type { CursorPage, NewsItem } from '@/types'

// برچسب دسته در کارت/پابرگ/آرشیو باید از همان فهرست دیتابیسی بیاید که نقشهٔ سایت
// را می‌سازد. دو رگرسیون گران این‌جا قفل می‌شود:
//   ۱) دستهٔ فقط‌دیتابیسی باید نام واقعی خودش را (رشته‌ای که در `NEWS_CATEGORIES`
//      نیست) روی کارت نشان دهد و بج به آرشیو ۲۰۰ همان دسته لینک بدهد؛
//   ۲) کارتی که دسته‌اش در فهرست نیست نباید بج بگیرد — یعنی برچسب از ثابت کد
//      خوانده نمی‌شود (اگر می‌شد، «مهاجرت و اقامت» روی کارت ظاهر می‌شد).

const DB_ONLY = 'دستهٔ آزمایشی فقط‌دیتابیسی'
const DB_ONLY_SLUG = 'db-only-probe'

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
vi.mock('@/services/jobsService', () => ({ fetchJobs: vi.fn(), fetchJobItem: vi.fn(), fetchSimilarJobs: vi.fn() }))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: vi.fn(),
  fetchClassifiedItem: vi.fn(),
  fetchSimilarClassifieds: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: vi.fn(),
  fetchBusinessItem: vi.fn(),
}))

const dbOnlyItem: NewsItem = {
  id: 'n-db',
  slug: 'db-only-news',
  title: 'خبر دستهٔ تازه',
  category: DB_ONLY_SLUG,
  publishedAt: '2026-11-20T09:00:00.000Z',
}

// دسته‌ای که فقط در ثابت کد هست و در فهرست دیتابیسی نیست.
const constantOnlyItem: NewsItem = {
  id: 'n-migration',
  slug: 'migration-news',
  title: 'خبر مهاجرت',
  category: 'migration',
  publishedAt: '2026-11-19T09:00:00.000Z',
}

function page(items: NewsItem[]): CursorPage<NewsItem> {
  return { items, limit: 20, hasMore: false, nextCursor: null }
}

function renderNews() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={['/news']}>
        <Routes>
          <Route path={ROUTE_PATTERNS.news} element={<NewsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  fetchNewsMock.mockReset()
  fetchNewsMock.mockResolvedValue(page([dbOnlyItem, constantOnlyItem]) as never)
  fetchNewsCategoriesMock.mockReset()
  fetchNewsCategoriesMock.mockResolvedValue([{ slug: DB_ONLY_SLUG, name: DB_ONLY }] as never)
})

describe('برچسب دسته در فهرست خبر', () => {
  it('دستهٔ فقط‌دیتابیسی نام واقعی و لینک آرشیو خودش را روی کارت می‌گیرد', async () => {
    renderNews()

    await screen.findByText('خبر دستهٔ تازه')
    // بج بعد از رسیدن فهرست دسته‌ها می‌آید؛ چون همان نام روی چیپ هم هست،
    // مستقیم داخل متای کارت می‌گردیم.
    await waitFor(() => {
      expect(document.querySelector('.news-card__meta .badge')?.textContent).toBe(DB_ONLY)
    })

    const badge = document.querySelector('.news-card__meta .badge') as HTMLAnchorElement
    expect(badge.getAttribute('href')).toBe(`/news/category/${DB_ONLY_SLUG}`)
    expect(badge.closest('.news-card')?.textContent).toContain('خبر دستهٔ تازه')
  })

  it('دسته‌ای که در فهرست دیتابیسی نیست بج نمی‌گیرد (برچسب از ثابت نمی‌آید)', async () => {
    renderNews()

    await screen.findByText('خبر مهاجرت')
    const cards = [...document.querySelectorAll('.news-card')]
    const migrationCard = cards.find((card) => card.textContent?.includes('خبر مهاجرت'))
    expect(migrationCard?.querySelector('.badge')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'مهاجرت و اقامت' })).not.toBeInTheDocument()
  })

  it('رشته نام فقط از داده می‌آید، نه از فهرست ثابت', () => {
    expect(NEWS_CATEGORIES.some((category) => category.label === DB_ONLY)).toBe(false)
    expect(NEWS_CATEGORIES.some((category) => category.slug === DB_ONLY_SLUG)).toBe(false)
  })
})

describe('پابرگ و آرشیو', () => {
  it('لینک‌های پابرگ از همان فهرست ساخته می‌شوند', () => {
    const client = createQueryClient()
    client.setQueryData(newsKeys.categories(), [{ slug: DB_ONLY_SLUG, name: DB_ONLY }])

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Footer />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const link = screen.getByRole('link', { name: DB_ONLY })
    expect(link.getAttribute('href')).toBe(`/news/category/${DB_ONLY_SLUG}`)
    // برچسب ثابت دستهٔ دیگر به‌عنوان fallback نباید منبع برچسب شود.
    expect(screen.queryByRole('link', { name: 'مهاجرت و اقامت' })).not.toBeInTheDocument()
  })

  it('SSR برای هر صفحه فهرست دسته را از دیتابیس پیش‌واکشی می‌کند', async () => {
    const client = createQueryClient()
    await prefetchRoute(client, '/news')

    expect(fetchNewsCategoriesMock).toHaveBeenCalledTimes(1)
    expect(client.getQueryData(newsKeys.categories())).toEqual([{ slug: DB_ONLY_SLUG, name: DB_ONLY }])
  })

  it('عنوان آرشیو همان نام دیتابیسی است', async () => {
    const result = await prefetchRoute(createQueryClient(), `/news/category/${DB_ONLY_SLUG}`)

    expect(result.status).toBeUndefined()
    expect(result.meta.title).toBe(`اخبار ${DB_ONLY}`)
    expect(result.canonicalPath).toBe(`/news/category/${DB_ONLY_SLUG}`)
    expect(ROUTES.news(DB_ONLY_SLUG)).toBe(`/news/category/${DB_ONLY_SLUG}`)
    expect(fetchNewsMock).toHaveBeenCalledWith({ category: DB_ONLY_SLUG, limit: 20 })
  })
})
