import { StrictMode, type ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ClassifiedsPage from '@/pages/ClassifiedsPage/ClassifiedsPage'
import JobsPage from '@/pages/JobsPage/JobsPage'
import { createQueryClient } from '@/lib/queryClient'
import type { Classified, CursorPage, Job, ListQuery } from '@/types'

// فیلتر دسته روی فهرست‌ها با همان قرارداد الان: پاسخ فهرست فقط `summary` دارد و
// `description` ندارد. این تست نشان می‌دهد انتخاب دسته، درخواست را با پارامتر
// درست می‌فرستد و کارت همان summary را نشان می‌دهد (هیچ چیز به متن کامل وابسته نیست).

const { fetchJobsMock, fetchClassifiedsMock, fetchTaxonomyMock } = vi.hoisted(() => ({
  fetchJobsMock: vi.fn(),
  fetchClassifiedsMock: vi.fn(),
  fetchTaxonomyMock: vi.fn(),
}))

vi.mock('@/services/jobsService', () => ({
  fetchJobs: fetchJobsMock,
  fetchJobItem: vi.fn(),
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: fetchClassifiedsMock,
  fetchClassifiedItem: vi.fn(),
}))
vi.mock('@/services/taxonomyService', () => ({
  fetchTaxonomy: fetchTaxonomyMock,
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

function jobPage(category: string | undefined): CursorPage<Job> {
  return {
    limit: 20,
    hasMore: false,
    nextCursor: null,
    items: [
      {
        id: `job-${category ?? 'all'}`,
        slug: `job-${category ?? 'all'}`,
        title: `آگهی ${category ?? 'همه'}`,
        company: 'شرکت آزمون',
        category: category ?? 'it',
        type: 'full-time',
        publishedAt: '2026-01-01T00:00:00.000Z',
        // قرارداد فهرست: فقط summary، بدون description.
        summary: `خلاصهٔ ${category ?? 'همه'}`,
      },
    ],
  }
}

function classifiedPage(category: string | undefined): CursorPage<Classified> {
  return {
    limit: 20,
    hasMore: false,
    nextCursor: null,
    items: [
      {
        id: `classified-${category ?? 'all'}`,
        slug: `classified-${category ?? 'all'}`,
        title: `آگهی ${category ?? 'همه'}`,
        category: category ?? 'housing',
        publishedAt: '2026-01-01T00:00:00.000Z',
        summary: `خلاصهٔ ${category ?? 'همه'}`,
      },
    ],
  }
}

beforeEach(() => {
  fetchJobsMock.mockReset()
  fetchJobsMock.mockImplementation(({ category }: ListQuery = {}) =>
    Promise.resolve(jobPage(category)),
  )
  fetchClassifiedsMock.mockReset()
  fetchClassifiedsMock.mockImplementation(({ category }: ListQuery = {}) =>
    Promise.resolve(classifiedPage(category)),
  )
  fetchTaxonomyMock.mockReset()
  fetchTaxonomyMock.mockImplementation((kind: string) => {
    if (kind === 'jobs') {
      return Promise.resolve({
        categories: [
          { slug: 'it', name_fa: 'IT و برنامه‌نویسی' },
          { slug: 'design', name_fa: 'طراحی و خلاقیت' },
        ],
        locations: [],
      })
    }
    if (kind === 'classifieds') {
      return Promise.resolve({
        categories: [
          { slug: 'market', name_fa: 'خرید و فروش' },
          { slug: 'services', name_fa: 'خدمات' },
        ],
        locations: [],
      })
    }
    return Promise.resolve({ categories: [], locations: [] })
  })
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

describe('فیلتر دسته روی فهرست‌های summary-only', () => {
  it('JobsPage دسته را به API می‌فرستد و summary دستهٔ تازه را نشان می‌دهد', async () => {
    renderPage(<JobsPage />, '/jobs')

    expect(await screen.findByText('خلاصهٔ همه')).toBeInTheDocument()
    const first = fetchJobsMock.mock.calls[0][0] as ListQuery
    expect(first.category).toBeUndefined()
    expect(first.limit).toBe(20)
    // هوک signal را از React Query گرفته و به سرویس داده است.
    const signal = (fetchJobsMock.mock.calls[0][1] as { signal?: AbortSignal } | undefined)?.signal
    expect(signal).toBeInstanceOf(AbortSignal)

    fireEvent.click(screen.getByRole('button', { name: /دسته‌های آگهی کاری/ }))
    fireEvent.click(screen.getByRole('button', { name: 'IT و برنامه‌نویسی' }))

    expect(await screen.findByText('خلاصهٔ it')).toBeInTheDocument()
    const filtered = fetchJobsMock.mock.calls.at(-1)?.[0] as ListQuery
    expect(filtered).toMatchObject({ category: 'it', limit: 20 })
    // متن کامل هرگز در پاسخ فهرست نبود و کارت هم چیزی از دست نداد.
    expect(document.querySelector('.job-card__description')?.textContent).toBe('خلاصهٔ it')
    expect(screen.queryByText('خلاصهٔ همه')).not.toBeInTheDocument()
  })

  it('ClassifiedsPage دسته را به API می‌فرستد و summary دستهٔ تازه را نشان می‌دهد', async () => {
    renderPage(<ClassifiedsPage />, '/classifieds')

    expect(await screen.findByText('خلاصهٔ همه')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /دسته‌های آگهی متفرقه/ }))
    fireEvent.click(screen.getByRole('button', { name: 'خرید و فروش' }))

    expect(await screen.findByText('خلاصهٔ market')).toBeInTheDocument()
    const filtered = fetchClassifiedsMock.mock.calls.at(-1)?.[0] as ListQuery
    expect(filtered).toMatchObject({ category: 'market', limit: 20 })
    expect(document.querySelector('.classified-card__description')?.textContent).toBe(
      'خلاصهٔ market',
    )
  })
})
