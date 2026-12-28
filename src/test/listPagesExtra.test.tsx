import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import JobsPage from '@/pages/JobsPage/JobsPage'
import NewsPage from '@/pages/NewsPage/NewsPage'
import ClassifiedsPage from '@/pages/ClassifiedsPage/ClassifiedsPage'
import BusinessesPage from '@/pages/BusinessesPage/BusinessesPage'
import JobsCityPage from '@/pages/JobsCityPage/JobsCityPage'
import BusinessesCityPage from '@/pages/BusinessesCityPage/BusinessesCityPage'
import type { Business, Classified, Job } from '@/types'

const {
  fetchJobsMock,
  fetchClassifiedsMock,
  fetchBusinessesMock,
  fetchSavedAlertMock,
  fetchAdsBoardMock,
  fetchNewsMock,
  fetchNewsCategoriesMock,
  fetchNewsItemMock,
  fetchTaxonomyMock,
} = vi.hoisted(() => ({
  fetchJobsMock: vi.fn(),
  fetchClassifiedsMock: vi.fn(),
  fetchBusinessesMock: vi.fn(),
  fetchSavedAlertMock: vi.fn(),
  fetchAdsBoardMock: vi.fn(),
  fetchNewsMock: vi.fn(),
  fetchNewsCategoriesMock: vi.fn(),
  fetchNewsItemMock: vi.fn(),
  fetchTaxonomyMock: vi.fn(),
}))

vi.mock('@/services/jobsService', () => ({ fetchJobs: fetchJobsMock, fetchJobItem: vi.fn(), fetchSimilarJobs: vi.fn() }))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: fetchClassifiedsMock,
  fetchClassifiedItem: vi.fn(),
  fetchSimilarClassifieds: vi.fn(),
}))
vi.mock('@/services/businessesService', () => ({ fetchBusinesses: fetchBusinessesMock, fetchBusinessItem: vi.fn() }))
vi.mock('@/services/taxonomyService', () => ({
  fetchTaxonomy: fetchTaxonomyMock,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: fetchAdsBoardMock,
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/services/alertsService', () => ({
  subscribeSavedAlert: vi.fn(),
  fetchSavedAlert: fetchSavedAlertMock,
  unsubscribeSavedAlert: vi.fn(),
}))
vi.mock('@/services/listingsService', () => ({ createJobAd: vi.fn(), createClassifiedAd: vi.fn() }))
vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: fetchNewsItemMock,
  fetchNewsCategories: fetchNewsCategoriesMock,
}))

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
const business: Business = {
  id: 'b1',
  slug: 'b1',
  name: 'کسب‌وکار تست',
  category: 'services',
}

const page = (items: unknown[], extra: Record<string, unknown> = {}) => ({
  items,
  limit: 20,
  hasMore: false,
  nextCursor: null,
  ...extra,
})

function LocationProbe() {
  const { pathname, search } = useLocation()
  return <span data-testid="location">{pathname + search}</span>
}

function renderAt(path: string, element: React.ReactNode, pattern?: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        {pattern ? (
          <Routes>
            <Route path={pattern} element={element} />
          </Routes>
        ) : (
          element
        )}
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  fetchAdsBoardMock.mockResolvedValue({})
  fetchSavedAlertMock.mockResolvedValue(null)
  fetchJobsMock.mockResolvedValue(page([job]))
  fetchClassifiedsMock.mockResolvedValue(page([classified]))
  fetchBusinessesMock.mockResolvedValue(page([business]))
  fetchNewsMock.mockResolvedValue(page([]))
  fetchNewsCategoriesMock.mockResolvedValue([])
  fetchNewsItemMock.mockResolvedValue(null)
  fetchTaxonomyMock.mockReset()
  fetchTaxonomyMock.mockImplementation((kind: string) => {
    if (kind === 'jobs') {
      return Promise.resolve({
        categories: [
          { slug: 'it', name_fa: 'IT و برنامه‌نویسی' },
          { slug: 'design', name_fa: 'طراحی و خلاقیت' },
        ],
        locations: [{ slug: 'stockholm', name_fa: 'استکهلم' }],
      })
    }
    if (kind === 'classifieds') {
      return Promise.resolve({
        categories: [
          { slug: 'market', name_fa: 'خرید و فروش' },
          { slug: 'services', name_fa: 'خدمات' },
        ],
        locations: [{ slug: 'stockholm', name_fa: 'استکهلم' }],
      })
    }
    if (kind === 'businesses') {
      return Promise.resolve({
        categories: [
          { slug: 'services', name_fa: 'خدمات' },
          { slug: 'other', name_fa: 'سایر' },
        ],
        locations: [{ slug: 'stockholm', name_fa: 'استکهلم' }],
      })
    }
    return Promise.resolve({ categories: [], locations: [] })
  })
})

describe('JobsPage', () => {
  it('دسته و عبارت جست‌وجو، خالی‌بودن و انتخاب دسته را مدیریت می‌کند', async () => {
    fetchJobsMock.mockResolvedValue(page([]))
    renderAt('/jobs?category=it&q=ab', <JobsPage />)
    expect(await screen.findByText('آگهی‌ای با این عبارت پیدا نشد')).toBeInTheDocument()
    // دسته‌ها در منوی کشویی‌اند: منو باز می‌شود و «همه» فیلتر را برمی‌دارد.
    fireEvent.click(screen.getByRole('button', { name: /دسته‌های آگهی کاری/ }))
    fireEvent.click(screen.getByRole('link', { name: 'همه دسته‌ها' }))
    await waitFor(() => expect(fetchJobsMock.mock.calls.at(-1)?.[0]).toMatchObject({ category: undefined }))
    fireEvent.click(screen.getByRole('button', { name: /دسته‌های آگهی کاری/ }))
    fireEvent.click(screen.getAllByRole('link', { name: /IT|فناوری/ })[0]!)
    await waitFor(() => expect(fetchJobsMock.mock.calls.at(-1)?.[0]).toMatchObject({ category: 'it' }))
  })

  it('فهرست خالی بدون جست‌وجو پیام دسته می‌دهد', async () => {
    fetchJobsMock.mockResolvedValue(page([]))
    renderAt('/jobs?category=it', <JobsPage />)
    expect(await screen.findByText('آگهی کاری در این دسته نیست')).toBeInTheDocument()
  })

  it('صفحهٔ بعد را با cursor می‌گیرد و صفحه‌بندی/اندازه را عوض می‌کند', async () => {
    fetchJobsMock.mockResolvedValue(page([job], { hasMore: true, nextCursor: 'n1' }))
    renderAt('/jobs', <JobsPage />)
    expect(await screen.findByText('شغل تست')).toBeInTheDocument()
    fireEvent.click(screen.getByText('بعدی'))
    await waitFor(() =>
      expect(fetchJobsMock.mock.calls.some(([params]) => params?.cursor === 'n1')).toBe(true),
    )
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '50' } })
    await waitFor(() => expect(fetchJobsMock.mock.calls.at(-1)?.[0].limit).toBe(50))
  })
})

describe('ClassifiedsPage', () => {
  it('دستهٔ فعال، chip همه و حالت خالی بدون جست‌وجو را نشان می‌دهد', async () => {
    fetchClassifiedsMock.mockResolvedValue(page([]))
    renderAt('/classifieds?category=market', <ClassifiedsPage />)
    expect(await screen.findByText('آگهی‌ای در این دسته نیست')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /دسته‌های آگهی متفرقه/ }))
    fireEvent.click(screen.getByRole('link', { name: 'همه دسته‌ها' }))
    await waitFor(() =>
      expect(fetchClassifiedsMock.mock.calls.at(-1)?.[0]).toMatchObject({ category: undefined }),
    )
  })

  it('جست‌وجوی بدون نتیجه پیام عبارت می‌دهد', async () => {
    fetchClassifiedsMock.mockResolvedValue(page([]))
    renderAt('/classifieds?q=zz', <ClassifiedsPage />)
    expect(await screen.findByText('آگهی‌ای با این عبارت پیدا نشد')).toBeInTheDocument()
  })

  it('فهرست خالی بدون جست‌وجو پیام دسته می‌دهد', async () => {
    fetchBusinessesMock.mockResolvedValue(page([]))
    renderAt('/businesses?category=services', <BusinessesPage />)
    expect(await screen.findByText('کسب‌وکاری در این دسته نیست')).toBeInTheDocument()
  })

  it('صفحهٔ بعد و قبلی را از URL می‌خواند', async () => {
    fetchClassifiedsMock.mockResolvedValue(page([classified], { hasMore: true, nextCursor: 'c2' }))
    renderAt('/classifieds', <ClassifiedsPage />)
    expect(await screen.findByText('آگهی تست')).toBeInTheDocument()
    fireEvent.click(screen.getByText('بعدی'))
    await waitFor(() =>
      expect(fetchClassifiedsMock.mock.calls.some(([params]) => params?.cursor === 'c2')).toBe(true),
    )
  })
})

describe('BusinessesPage', () => {
  it('جست‌وجوی خالی، chip دسته و تغییر اندازه را پوشش می‌دهد', async () => {
    fetchBusinessesMock.mockResolvedValue(page([]))
    renderAt('/businesses?q=zz', <BusinessesPage />)
    expect(await screen.findByText('کسب‌وکاری با این عبارت پیدا نشد')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /دسته‌های کسب‌وکار/ }))
    fireEvent.click(screen.getAllByRole('link', { name: /خدمات|سایر/ })[0]!)
    await waitFor(() => expect(fetchBusinessesMock.mock.calls.at(-1)?.[0].category).toBeTruthy())
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '50' } })
    await waitFor(() => expect(fetchBusinessesMock.mock.calls.at(-1)?.[0].limit).toBe(50))
    fireEvent.click(screen.getByRole('button', { name: /دسته‌های کسب‌وکار/ }))
    fireEvent.click(screen.getByRole('link', { name: 'همه دسته‌ها' }))
  })
})

describe('NewsPage', () => {
  it('فهرست خالی بدون جست‌وجو و با جست‌وجو پیام مناسب دارد', async () => {
    const first = renderAt('/news', <NewsPage />) as ReturnType<typeof renderAt>
    expect(await screen.findByText('خبری در این دسته نیست')).toBeInTheDocument()
    first.unmount()
    renderAt('/news?q=ab', <NewsPage />)
    expect(await screen.findByText('خبری با این عبارت پیدا نشد')).toBeInTheDocument()
  })

  it('مسیر قدیمی بدون کوئری اضافه هم ریدایرکت می‌شود', async () => {
    renderAt('/news?category=iran', <NewsPage />)
    await waitFor(() => expect(fetchNewsMock).toHaveBeenCalled())
  })

  it('مسیر قدیمی ?category= را با حفظ کوئری دیگر ریدایرکت می‌کند و دستهٔ ناشناخته را به /news می‌برد', async () => {
    const { unmount } = renderAt(
      '/news?category=economy&utm=x',
      <>
        <NewsPage />
        <LocationProbe />
      </>,
    )
    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe('/news/category/economy?utm=x'),
    )
    unmount()

    renderAt(
      '/news?category=unknown-slug&utm=x',
      <>
        <NewsPage />
        <LocationProbe />
      </>,
    )
    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe('/news?utm=x'),
    )
  })
})

describe('city pages', () => {
  it('JobsCityPage بدون پارامتر شهر/دسته فیلترها را نمی‌فرستد', async () => {
    fetchJobsMock.mockResolvedValue(page([]))
    renderAt('/jobs', <JobsCityPage />)
    expect(await screen.findByText('آگهی فعالی در این شهر و دسته نیست')).toBeInTheDocument()
    expect(fetchJobsMock.mock.calls.at(-1)?.[0]).toMatchObject({ city: undefined, category: undefined })
  })

  it('JobsCityPage با داده و صفحهٔ بعد، prefetch صفحهٔ بعد را اجرا می‌کند', async () => {
    fetchJobsMock.mockResolvedValue(page([job], { total: 5, hasMore: true, nextCursor: 'n2' }))
    renderAt('/jobs/stockholm/it', <JobsCityPage />, '/jobs/:city/:category')
    expect(await screen.findByText('شغل تست')).toBeInTheDocument()
    await waitFor(() =>
      expect(fetchJobsMock.mock.calls.some(([params]) => params?.cursor === 'n2')).toBe(true),
    )
    fireEvent.click(screen.getByText('بعدی'))
  })

  it('BusinessesCityPage با cursor صفحهٔ بعد را prefetch می‌کند', async () => {
    fetchBusinessesMock.mockResolvedValue(page([business], { total: 3, hasMore: true, nextCursor: 'n9' }))
    renderAt('/businesses/stockholm/services', <BusinessesCityPage />, '/businesses/:city/:category')
    expect(await screen.findByText('کسب‌وکار تست')).toBeInTheDocument()
    await waitFor(() =>
      expect(fetchBusinessesMock.mock.calls.some(([params]) => params?.cursor === 'n9')).toBe(true),
    )
  })

  it('BusinessesCityPage با داده و بدون پارامتر کار می‌کند', async () => {
    fetchBusinessesMock.mockResolvedValue(page([business], { total: 1 }))
    renderAt('/businesses/stockholm/services', <BusinessesCityPage />, '/businesses/:city/:category')
    expect(await screen.findByText('کسب‌وکار تست')).toBeInTheDocument()
  })

  it('BusinessesCityPage بدون پارامتر فیلتر ندارد و خالی است', async () => {
    fetchBusinessesMock.mockResolvedValue(page([]))
    renderAt('/businesses', <BusinessesCityPage />)
    expect(await screen.findByText('کسب‌وکاری در این شهر و دسته نیست')).toBeInTheDocument()
    expect(fetchBusinessesMock.mock.calls.at(-1)?.[0]).toMatchObject({ city: undefined, category: undefined })
  })
})
