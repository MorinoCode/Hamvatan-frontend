import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BusinessesCityPage from '@/pages/BusinessesCityPage/BusinessesCityPage'
import BusinessesPage from '@/pages/BusinessesPage/BusinessesPage'
import ClassifiedsPage from '@/pages/ClassifiedsPage/ClassifiedsPage'
import HomePage from '@/pages/HomePage/HomePage'
import JobsCityPage from '@/pages/JobsCityPage/JobsCityPage'
import JobsPage from '@/pages/JobsPage/JobsPage'
import NewsPage from '@/pages/NewsPage/NewsPage'
import { ApiError } from '@/services/apiClient'
import type { Business, Classified, Job, NewsItem } from '@/types'

const m = vi.hoisted(() => ({
  fetchJobs: vi.fn(),
  fetchClassifieds: vi.fn(),
  fetchBusinesses: vi.fn(),
  fetchNews: vi.fn(),
  fetchNewsCategories: vi.fn(),
  fetchTaxonomy: vi.fn(),
}))

vi.mock('@/services/jobsService', () => ({ fetchJobs: m.fetchJobs, fetchJobItem: vi.fn(), fetchSimilarJobs: vi.fn() }))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: m.fetchClassifieds,
  fetchClassifiedItem: vi.fn(),
  fetchSimilarClassifieds: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({ fetchBusinesses: m.fetchBusinesses, fetchBusinessItem: vi.fn() }))
vi.mock('@/services/newsService', () => ({
  fetchNews: m.fetchNews,
  fetchNewsItem: vi.fn(),
  fetchNewsCategories: m.fetchNewsCategories,
}))
vi.mock('@/services/taxonomyService', () => ({ fetchTaxonomy: m.fetchTaxonomy }))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/services/alertsService', () => ({
  subscribeSavedAlert: vi.fn(),
  fetchSavedAlert: vi.fn(async () => null),
  unsubscribeSavedAlert: vi.fn(),
}))
vi.mock('@/services/listingsService', () => ({ createJobAd: vi.fn(), createClassifiedAd: vi.fn() }))

const job: Job = {
  id: 'j1',
  slug: 'j1',
  title: 'شغل تست',
  company: 'شرکت',
  category: 'it',
  type: 'full-time',
  publishedAt: '2026-01-01T00:00:00.000Z',
}
const classified: Classified = {
  id: 'c1',
  slug: 'c1',
  title: 'آگهی تست',
  category: 'market',
  publishedAt: '2026-01-01T00:00:00.000Z',
}
const business: Business = { id: 'b1', slug: 'b1', name: 'کسب‌وکار تست', category: 'services' }
const news: NewsItem = {
  id: 'n1',
  slug: 'n1',
  title: 'خبر تست',
  excerpt: 'لید',
  body: ['متن'],
  category: 'iran',
  publishedAt: '2026-01-01T00:00:00.000Z',
  readingTime: 2,
}

const page = (items: unknown[]) => ({ items, limit: 20, hasMore: false, nextCursor: null, total: items.length })
const serverError = () => new ApiError('boom', { status: 500 })
const RETRY = 'تلاش دوباره برای بارگذاری فهرست'

function renderAt(path: string, element: ReactElement, pattern = '*') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  m.fetchJobs.mockResolvedValue(page([job]))
  m.fetchClassifieds.mockResolvedValue(page([classified]))
  m.fetchBusinesses.mockResolvedValue(page([business]))
  m.fetchNews.mockResolvedValue(page([news]))
  m.fetchNewsCategories.mockResolvedValue([])
  m.fetchTaxonomy.mockImplementation(async (kind: string) => ({
    categories: kind === 'jobs' ? [{ slug: 'it', name_fa: 'IT' }] : [{ slug: 'services', name_fa: 'خدمات' }],
    locations: [{ slug: 'stockholm', name_fa: 'استکهلم' }],
  }))
})

describe('list pages: failed load and retry', () => {
  it.each([
    ['JobsPage', '/jobs', <JobsPage key="j" />, '*', m.fetchJobs, 'خطا در بارگذاری آگهی‌های کاری', 'شغل تست'],
    ['ClassifiedsPage', '/classifieds', <ClassifiedsPage key="c" />, '*', m.fetchClassifieds, 'خطا در بارگذاری آگهی‌های متفرقه', 'آگهی تست'],
    ['BusinessesPage', '/businesses', <BusinessesPage key="b" />, '*', m.fetchBusinesses, 'خطا در بارگذاری کسب‌وکارها', 'کسب‌وکار تست'],
    ['NewsPage', '/news', <NewsPage key="n" />, '*', m.fetchNews, 'خطا در بارگذاری اخبار', 'خبر تست'],
    ['JobsCityPage', '/jobs/stockholm/it', <JobsCityPage key="jc" />, '/jobs/:city/:category', m.fetchJobs, 'خطا در بارگذاری آگهی‌ها', 'شغل تست'],
    ['BusinessesCityPage', '/businesses/stockholm/services', <BusinessesCityPage key="bc" />, '/businesses/:city/:category', m.fetchBusinesses, 'خطا در بارگذاری کسب‌وکارها', 'کسب‌وکار تست'],
  ] as const)('%s shows its error panel and retry reloads the list', async (_n, path, element, pattern, fetcher, title, itemText) => {
    const user = userEvent.setup()
    fetcher.mockRejectedValueOnce(serverError())
    renderAt(path, element, pattern)
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.queryByText(itemText)).not.toBeInTheDocument()
    const calls = fetcher.mock.calls.length
    await user.click(screen.getByRole('button', { name: RETRY }))
    expect(await screen.findByText(itemText)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument()
    expect(fetcher.mock.calls.length).toBeGreaterThan(calls)
  })
})

describe('JobsCityPage', () => {
  it('an unknown city renders the not-found page', async () => {
    renderAt('/jobs/atlantis/it', <JobsCityPage />, '/jobs/:city/:category')
    expect(await screen.findByRole('heading', { name: 'این صفحه پیدا نشد' })).toBeInTheDocument()
    await waitFor(() => expect(m.fetchTaxonomy).toHaveBeenCalledWith('jobs'))
    expect(screen.queryByText('شغل تست')).not.toBeInTheDocument()
  })
})

describe('HomePage: per-section failure and retry', () => {
  it.each([
    ['news', m.fetchNews, 'خطا در بارگذاری اخبار', 'خبر تست'],
    ['jobs', m.fetchJobs, 'خطا در بارگذاری آگهی‌های کاری', 'شغل تست'],
    ['classifieds', m.fetchClassifieds, 'خطا در بارگذاری آگهی‌ها', 'آگهی تست'],
  ] as const)('a failed %s section shows only its own error and retry fills it', async (_s, fetcher, title, itemText) => {
    const user = userEvent.setup()
    fetcher.mockRejectedValueOnce(serverError())
    renderAt('/', <HomePage />)
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: RETRY })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: RETRY }))
    expect(await screen.findByText(itemText)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument()
  })
})
