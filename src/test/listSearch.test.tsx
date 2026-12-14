import { StrictMode, type ReactNode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { createElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BusinessesPage from '@/pages/BusinessesPage/BusinessesPage'
import ClassifiedsPage from '@/pages/ClassifiedsPage/ClassifiedsPage'
import JobsPage from '@/pages/JobsPage/JobsPage'
import NewsPage from '@/pages/NewsPage/NewsPage'
import { createQueryClient } from '@/lib/queryClient'
import type { Business, Classified, CursorPage, Job, ListQuery, NewsItem } from '@/types'

// جست‌وجو سمت سرور است: صفحه فقط `q` را در پارامترها می‌فرستد و همان summary
// برگشتی را نشان می‌دهد. این تست ثابت می‌کند عبارت با تأخیر (debounce) می‌رود،
// عبارت یک‌نویسه‌ای فرستاده نمی‌شود و نتیجهٔ جست‌وجو در کارت می‌آید.

const {
  fetchJobsMock,
  fetchClassifiedsMock,
  fetchBusinessesMock,
  fetchJobItemMock,
  fetchClassifiedItemMock,
  fetchBusinessItemMock,
  fetchNewsMock,
} = vi.hoisted(() => ({
  fetchJobsMock: vi.fn(),
  fetchClassifiedsMock: vi.fn(),
  fetchBusinessesMock: vi.fn(),
  fetchJobItemMock: vi.fn(),
  fetchClassifiedItemMock: vi.fn(),
  fetchBusinessItemMock: vi.fn(),
  fetchNewsMock: vi.fn(),
}))

vi.mock('@/services/jobsService', () => ({
  fetchJobs: fetchJobsMock,
  fetchJobItem: fetchJobItemMock,
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: fetchClassifiedsMock,
  fetchClassifiedItem: fetchClassifiedItemMock,
}))
vi.mock('@/services/businessesService', () => ({
  fetchBusinesses: fetchBusinessesMock,
  fetchBusinessItem: fetchBusinessItemMock,
}))
vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/services/listingsService', () => ({
  createJobAd: vi.fn(),
  createClassifiedAd: vi.fn(),
}))

function jobPage(q: string | undefined): CursorPage<Job> {
  return {
    limit: 10,
    hasMore: false,
    nextCursor: null,
    items: [
      {
        id: `job-${q ?? 'all'}`,
        slug: `job-${q ?? 'all'}`,
        title: `آگهی ${q ?? 'همه'}`,
        company: 'شرکت آزمون',
        category: 'it',
        type: 'full-time',
        publishedAt: '2026-01-01T00:00:00.000Z',
        summary: `نتیجهٔ ${q ?? 'همه'}`,
      },
    ],
  }
}

function classifiedPage(q: string | undefined): CursorPage<Classified> {
  return {
    limit: 10,
    hasMore: false,
    nextCursor: null,
    items: [
      {
        id: `classified-${q ?? 'all'}`,
        slug: `classified-${q ?? 'all'}`,
        title: `آگهی ${q ?? 'همه'}`,
        category: 'housing',
        publishedAt: '2026-01-01T00:00:00.000Z',
        summary: `نتیجهٔ ${q ?? 'همه'}`,
      },
    ],
  }
}

function businessPage(q: string | undefined): CursorPage<Business> {
  return {
    limit: 20,
    hasMore: false,
    nextCursor: null,
    items: [
      {
        id: `business-${q ?? 'all'}`,
        slug: `business-${q ?? 'all'}`,
        name: `کسب‌وکار ${q ?? 'همه'}`,
        category: 'services',
        tagline: `معرفی ${q ?? 'همه'}`,
      },
    ],
  }
}

function newsPage(q: string | undefined): CursorPage<NewsItem> {
  return {
    limit: 10,
    hasMore: false,
    nextCursor: null,
    items: [
      {
        id: `news-${q ?? 'all'}`,
        slug: `news-${q ?? 'all'}`,
        title: `خبر ${q ?? 'همه'}`,
        excerpt: `خلاصهٔ ${q ?? 'همه'}`,
        category: 'sweden',
        publishedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  }
}

beforeEach(() => {
  fetchNewsMock.mockReset()
  fetchNewsMock.mockImplementation(({ q }: ListQuery = {}) => Promise.resolve(newsPage(q)))
  fetchBusinessesMock.mockReset()
  fetchBusinessesMock.mockImplementation(({ q }: ListQuery = {}) =>
    Promise.resolve(businessPage(q)),
  )
  fetchJobsMock.mockReset()
  fetchJobsMock.mockImplementation(({ q }: ListQuery = {}) => Promise.resolve(jobPage(q)))
  fetchClassifiedsMock.mockReset()
  fetchClassifiedsMock.mockImplementation(({ q }: ListQuery = {}) =>
    Promise.resolve(classifiedPage(q)),
  )
})

function renderPage(ui: ReactNode, entry: string) {
  const client = createQueryClient()
  return render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
}

describe('جست‌وجوی سمت سرور روی فهرست‌ها', () => {
  it('JobsPage عبارت را با debounce به API می‌فرستد و نتیجه را نشان می‌دهد', async () => {
    renderPage(createElement(JobsPage), '/jobs')
    expect(await screen.findByText('نتیجهٔ همه')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: 'جست‌وجو در آگهی‌های کاری' }), {
      target: { value: 'بیمارستان' },
    })

    // نتیجهٔ جست‌وجو (بعد از debounce) در کارت می‌آید؛ متن با <mark> شکسته
    // می‌شود، پس textContent کارت سنجیده می‌شود.
    await waitFor(
      () =>
        expect(document.querySelector('.job-card__description')?.textContent).toBe(
          'نتیجهٔ بیمارستان',
        ),
      { timeout: 2000 },
    )
    const last = fetchJobsMock.mock.calls.at(-1)?.[0] as ListQuery
    expect(last.q).toBe('بیمارستان')
    expect(document.querySelector('.job-card__description')?.textContent).toBe(
      'نتیجهٔ بیمارستان',
    )
  })

  it('عبارت یک‌نویسه‌ای درخواست نمی‌سازد', async () => {
    renderPage(createElement(JobsPage), '/jobs')
    await screen.findByText('نتیجهٔ همه')
    const callsBefore = fetchJobsMock.mock.calls.length

    fireEvent.change(screen.getByRole('searchbox', { name: 'جست‌وجو در آگهی‌های کاری' }), {
      target: { value: 'ب' },
    })
    await new Promise((resolve) => setTimeout(resolve, 600))

    expect(fetchJobsMock.mock.calls.length).toBe(callsBefore)
    expect(fetchJobsMock.mock.calls.some(([params]) => (params as ListQuery).q === 'ب')).toBe(false)
  })

  it('BusinessesPage هم q را می‌فرستد و نتیجهٔ دایرکتوری را نشان می‌دهد', async () => {
    renderPage(createElement(BusinessesPage), '/businesses')
    expect(await screen.findByText('کسب‌وکار همه')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: 'جست‌وجو در کسب‌وکارها' }), {
      target: { value: 'رستوران' },
    })

    await waitFor(
      () =>
        expect(document.querySelector('.business-card__summary')?.textContent).toBe(
          'معرفی رستوران',
        ),
      { timeout: 2000 },
    )
    const last = fetchBusinessesMock.mock.calls.at(-1)?.[0] as ListQuery
    expect(last.q).toBe('رستوران')
  })

  it('NewsPage عبارت را می‌فرستد و در کارت برجسته می‌کند', async () => {
    renderPage(createElement(NewsPage), '/news')
    expect(await screen.findByText('خبر همه')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: 'جست‌وجو در اخبار' }), {
      target: { value: 'بیمه' },
    })

    await waitFor(
      () => expect(document.querySelector('.news-card__title')?.textContent).toBe('خبر بیمه'),
      { timeout: 2000 },
    )
    const last = fetchNewsMock.mock.calls.at(-1)?.[0] as ListQuery
    expect(last.q).toBe('بیمه')
    expect(document.querySelector('.news-card__title mark')?.textContent).toBe('بیمه')
  })

  it('ClassifiedsPage همان پارامتر q را می‌فرستد', async () => {
    renderPage(createElement(ClassifiedsPage), '/classifieds')
    expect(await screen.findByText('نتیجهٔ همه')).toBeInTheDocument()

    fireEvent.change(
      screen.getByRole('searchbox', { name: 'جست‌وجو در آگهی‌های متفرقه' }),
      { target: { value: 'دوچرخه' } },
    )

    await waitFor(
      () =>
        expect(document.querySelector('.classified-card__description')?.textContent).toBe(
          'نتیجهٔ دوچرخه',
        ),
      { timeout: 2000 },
    )
    const last = fetchClassifiedsMock.mock.calls.at(-1)?.[0] as ListQuery
    expect(last.q).toBe('دوچرخه')
  })
})
