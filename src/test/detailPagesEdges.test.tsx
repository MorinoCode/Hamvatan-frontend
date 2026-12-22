import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BusinessDetailPage from '@/pages/BusinessDetailPage/BusinessDetailPage'
import ClassifiedDetailPage from '@/pages/ClassifiedDetailPage/ClassifiedDetailPage'
import JobDetailPage from '@/pages/JobDetailPage/JobDetailPage'
import NewsDetailPage from '@/pages/NewsDetailPage/NewsDetailPage'
import { ApiError } from '@/services/apiClient'
import type { Business, Classified, Job, NewsItem } from '@/types'

const m = vi.hoisted(() => ({
  fetchBusinessItem: vi.fn(),
  fetchBusinesses: vi.fn(),
  fetchClassifiedItem: vi.fn(),
  fetchSimilarClassifieds: vi.fn(),
  fetchJobItem: vi.fn(),
  fetchSimilarJobs: vi.fn(),
  fetchNewsItem: vi.fn(),
  fetchNews: vi.fn(),
  fetchNewsCategories: vi.fn(),
}))

vi.mock('@/services/businessesService', () => ({
  fetchBusinessItem: m.fetchBusinessItem,
  fetchBusinesses: m.fetchBusinesses,
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifiedItem: m.fetchClassifiedItem,
  fetchSimilarClassifieds: m.fetchSimilarClassifieds,
  fetchClassifieds: vi.fn(),
}))
vi.mock('@/services/jobsService', () => ({
  fetchJobItem: m.fetchJobItem,
  fetchSimilarJobs: m.fetchSimilarJobs,
  fetchJobs: vi.fn(),
}))
vi.mock('@/services/newsService', () => ({
  fetchNewsItem: m.fetchNewsItem,
  fetchNews: m.fetchNews,
  fetchNewsCategories: m.fetchNewsCategories,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/services/reportsService', () => ({ submitContentReport: vi.fn() }))

const business: Business = {
  id: 'b1',
  slug: 'demo-business',
  name: 'کسب‌وکار نمونه',
  category: 'food',
  description: ['متن معرفی'],
}

const classified: Classified = {
  id: 'c1',
  slug: 'c1',
  title: 'دوچرخه',
  category: 'market',
  city: 'Uppsala',
  publishedAt: '2026-01-01T00:00:00.000Z',
  description: 'توضیح',
}

const job: Job = {
  id: 'j1',
  slug: 'j1',
  title: 'برنامه‌نویس',
  company: 'شرکت نمونه',
  category: 'it',
  type: 'full-time',
  city: 'Stockholm',
  publishedAt: '2026-01-01T00:00:00.000Z',
  description: 'متن آگهی',
}

const news: NewsItem = {
  id: 'n1',
  slug: 'demo',
  title: 'خبر فارسی',
  excerpt: 'لید',
  body: ['پاراگراف'],
  category: 'iran',
  publishedAt: '2026-01-01T00:00:00.000Z',
  readingTime: 3,
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

function renderAt(path: string, pattern: string, element: ReactElement) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const serverError = () => new ApiError('boom', { status: 500 })

beforeEach(() => {
  vi.clearAllMocks()
  m.fetchBusinessItem.mockResolvedValue(business)
  m.fetchBusinesses.mockResolvedValue({ items: [], limit: 4, hasMore: false, nextCursor: null })
  m.fetchClassifiedItem.mockResolvedValue(classified)
  m.fetchSimilarClassifieds.mockResolvedValue([])
  m.fetchJobItem.mockResolvedValue(job)
  m.fetchSimilarJobs.mockResolvedValue([])
  m.fetchNewsItem.mockResolvedValue(news)
  m.fetchNews.mockResolvedValue({ items: [], limit: 20, hasMore: false, nextCursor: null })
  m.fetchNewsCategories.mockResolvedValue([])
})

describe('BusinessDetailPage edges', () => {
  const at = () => renderAt('/businesses/demo-business', '/businesses/:slug', <BusinessDetailPage />)

  it('lists other businesses of the same category, excluding itself and capped at three', async () => {
    const others = ['a', 'b', 'c', 'd'].map((s) => ({ ...business, id: s, slug: s, name: `دیگر ${s}` }))
    m.fetchBusinesses.mockResolvedValue({ items: [business, ...others], limit: 4, hasMore: false, nextCursor: null })
    at()
    expect(await screen.findByRole('heading', { name: 'کسب‌وکارهای مشابه' })).toBeInTheDocument()
    expect(screen.getByText('دیگر a')).toBeInTheDocument()
    expect(screen.getByText('دیگر c')).toBeInTheDocument()
    expect(screen.queryByText('دیگر d')).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'کسب‌وکار نمونه' })).toHaveLength(1)
    expect(m.fetchBusinesses).toHaveBeenCalledWith({ category: 'food', limit: 4 }, expect.anything())
  })

  it('a moved slug redirects to the new address', async () => {
    m.fetchBusinessItem.mockRejectedValueOnce(
      new ApiError('moved', { status: 404, code: 'moved', details: { movedTo: '/businesses/new-slug' } }),
    )
    at()
    expect(await screen.findByRole('heading', { name: 'کسب‌وکار نمونه' })).toBeInTheDocument()
    expect(m.fetchBusinessItem).toHaveBeenLastCalledWith('new-slug', expect.anything())
  })

  it('a moved error without a target falls back to the error view', async () => {
    m.fetchBusinessItem.mockRejectedValue(new ApiError('moved', { status: 404, code: 'moved' }))
    at()
    expect(await screen.findByRole('heading', { name: 'خطا در بارگذاری پروفایل کسب‌وکار' })).toBeInTheDocument()
    expect(screen.queryByTestId('location')).not.toBeInTheDocument()
  })

  it('a non-API failure shows the error view and retry refetches the profile', async () => {
    const user = userEvent.setup()
    m.fetchBusinessItem.mockRejectedValueOnce(new Error('network down'))
    at()
    expect(await screen.findByRole('heading', { name: 'خطا در بارگذاری پروفایل کسب‌وکار' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری جزئیات' }))
    expect(await screen.findByRole('heading', { name: 'کسب‌وکار نمونه' })).toBeInTheDocument()
    expect(m.fetchBusinessItem).toHaveBeenCalledTimes(2)
  })
})

describe('ClassifiedDetailPage edges', () => {
  const at = () => renderAt('/classifieds/c1', '/classifieds/:slug', <ClassifiedDetailPage />)

  it('a server error shows the error view and retry loads the ad', async () => {
    const user = userEvent.setup()
    m.fetchClassifiedItem.mockRejectedValueOnce(serverError())
    at()
    expect(await screen.findByRole('heading', { name: 'خطا در بارگذاری آگهی' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری جزئیات' }))
    expect(await screen.findByRole('heading', { name: 'دوچرخه' })).toBeInTheDocument()
    expect(m.fetchClassifiedItem).toHaveBeenCalledTimes(2)
  })

  it('an unknown category renders no category badge and no image block', async () => {
    m.fetchClassifiedItem.mockResolvedValue({ ...classified, category: 'no-such-category' })
    at()
    await screen.findByRole('heading', { name: 'دوچرخه' })
    expect(document.querySelector('.classified-detail__header .badge')).toBeNull()
    expect(document.querySelector('.classified-detail__image')).toBeNull()
  })

  it('uses the image dimensions sent by the server', async () => {
    m.fetchClassifiedItem.mockResolvedValue({ ...classified, image: { url: '/u/bike.jpg', width: 1200, height: 900 } })
    at()
    await screen.findByRole('heading', { name: 'دوچرخه' })
    const img = document.querySelector('.classified-detail__image img')!
    expect(img).toHaveAttribute('width', '1200')
    expect(img).toHaveAttribute('height', '900')
    expect(img.getAttribute('src')).toContain('/u/bike.jpg')
    expect(img).toHaveAttribute('alt', 'دوچرخه')
  })

  it('falls back to 800x450 when the image has no dimensions', async () => {
    m.fetchClassifiedItem.mockResolvedValue({ ...classified, image: { url: '/u/bike.jpg', width: null, height: null } })
    at()
    await screen.findByRole('heading', { name: 'دوچرخه' })
    const img = document.querySelector('.classified-detail__image img')!
    expect(img).toHaveAttribute('width', '800')
    expect(img).toHaveAttribute('height', '450')
  })
})

describe('JobDetailPage edges', () => {
  it('a server error shows the error view and retry loads the job', async () => {
    const user = userEvent.setup()
    m.fetchJobItem.mockRejectedValueOnce(serverError())
    renderAt('/jobs/j1', '/jobs/:slug', <JobDetailPage />)
    expect(await screen.findByRole('heading', { name: 'خطا در بارگذاری آگهی' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری جزئیات' }))
    expect(await screen.findByRole('heading', { name: 'برنامه‌نویس' })).toBeInTheDocument()
    expect(m.fetchJobItem).toHaveBeenCalledTimes(2)
  })
})

describe('NewsDetailPage edges', () => {
  const at = () => renderAt('/news/demo', '/news/:slug', <NewsDetailPage />)

  it('a moved slug redirects to the new address', async () => {
    m.fetchNewsItem.mockRejectedValueOnce(new ApiError('moved', { status: 404, code: 'moved', details: { movedTo: '/news/new-slug' } }))
    at()
    expect(await screen.findByRole('heading', { name: 'خبر فارسی', level: 1 })).toBeInTheDocument()
    expect(m.fetchNewsItem).toHaveBeenLastCalledWith('new-slug', expect.anything())
  })

  it('a non-moved API error shows the error view and retry loads the article', async () => {
    const user = userEvent.setup()
    m.fetchNewsItem.mockRejectedValueOnce(serverError())
    at()
    expect(await screen.findByRole('heading', { name: 'خطا در بارگذاری خبر' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'تلاش دوباره برای بارگذاری جزئیات' }))
    expect(await screen.findByRole('heading', { name: 'خبر فارسی', level: 1 })).toBeInTheDocument()
    await waitFor(() => expect(m.fetchNewsItem).toHaveBeenCalledTimes(2))
  })

  it('a plain (non-API) error shows the error view without redirecting', async () => {
    m.fetchNewsItem.mockRejectedValue(new Error('offline'))
    at()
    expect(await screen.findByRole('heading', { name: 'خطا در بارگذاری خبر' })).toBeInTheDocument()
    expect(screen.queryByTestId('location')).not.toBeInTheDocument()
  })
})
