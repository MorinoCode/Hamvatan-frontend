import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ClassifiedDetailPage from '@/pages/ClassifiedDetailPage/ClassifiedDetailPage'
import JobDetailPage from '@/pages/JobDetailPage/JobDetailPage'
import { createQueryClient } from '@/lib/queryClient'
import { ApiError } from '@/services/apiClient'
import type { Classified, Job } from '@/types'

// لینک قدیمی آگهی منقضی: ۴۱۰ باید به صفحهٔ «منقضی شده + مشابه‌ها» تبدیل شود،
// نه EmptyState «پیدا نشد». خود آگهی منقضی هم نباید تماس/متنش نمایش داده شود.

const { fetchJobItemMock, fetchSimilarJobsMock, fetchClassifiedItemMock, fetchSimilarClassifiedsMock } =
  vi.hoisted(() => ({
    fetchJobItemMock: vi.fn(),
    fetchSimilarJobsMock: vi.fn(),
    fetchClassifiedItemMock: vi.fn(),
    fetchSimilarClassifiedsMock: vi.fn(),
  }))

vi.mock('@/services/jobsService', () => ({
  fetchJobs: vi.fn(),
  fetchJobItem: fetchJobItemMock,
  fetchSimilarJobs: fetchSimilarJobsMock,
}))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: vi.fn(),
  fetchClassifiedItem: fetchClassifiedItemMock,
  fetchSimilarClassifieds: fetchSimilarClassifiedsMock,
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

const similarJob: Job = {
  id: '9',
  slug: 'live-react-job',
  title: 'برنامه‌نویس React تازه',
  company: 'Test AB',
  category: 'it',
  type: 'full-time',
  publishedAt: '2026-11-20T00:00:00.000Z',
  summary: 'یک فرصت تازه',
}

const similarClassified: Classified = {
  id: '10',
  slug: 'live-apartment',
  title: 'آپارتمان تازه',
  category: 'housing',
  publishedAt: '2026-11-20T00:00:00.000Z',
  summary: 'آگهی تازهٔ مسکن',
}

function renderAt(path: string, route: string, element: ReactNode) {
  const client = createQueryClient()
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  fetchJobItemMock.mockReset()
  fetchSimilarJobsMock.mockReset()
  fetchClassifiedItemMock.mockReset()
  fetchSimilarClassifiedsMock.mockReset()
})

describe('صفحهٔ آگهی منقضی (۴۱۰)', () => {
  it('برای آگهی کاری منقضی، پیام و آگهی‌های مشابه را نشان می‌دهد', async () => {
    fetchJobItemMock.mockRejectedValue(
      new ApiError('این آگهی منقضی شده است', {
        status: 410,
        code: 'listing_expired',
        details: {
          kind: 'job',
          id: '1',
          title: 'کارمند فروش قدیمی',
          category: 'it',
          expiredAt: '2026-11-01T10:00:00.000Z',
        },
      }),
    )
    fetchSimilarJobsMock.mockResolvedValue([similarJob])

    renderAt('/jobs/old-sales-job', '/jobs/:slug', <JobDetailPage />)

    expect(await screen.findByText('این آگهی منقضی شده است')).toBeInTheDocument()
    expect(screen.getByText(/کارمند فروش قدیمی/)).toBeInTheDocument()
    expect(await screen.findByText('برنامه‌نویس React تازه')).toBeInTheDocument()
    expect(fetchSimilarJobsMock).toHaveBeenCalledWith('old-sales-job', expect.anything())
    // فرم گزارش/تماس برای محتوای منقضی وجود ندارد.
    expect(screen.queryByRole('button', { name: 'گزارش این محتوا' })).not.toBeInTheDocument()
    expect(screen.queryByText('این آگهی پیدا نشد')).not.toBeInTheDocument()
  })

  it('برای آگهی متفرقهٔ منقضی، دسته و مشابه‌های همان دسته را نشان می‌دهد', async () => {
    fetchClassifiedItemMock.mockRejectedValue(
      new ApiError('این آگهی منقضی شده است', {
        status: 410,
        code: 'listing_expired',
        details: {
          kind: 'classified',
          id: '2',
          title: 'آپارتمان قدیمی',
          category: 'housing',
          expiredAt: null,
        },
      }),
    )
    fetchSimilarClassifiedsMock.mockResolvedValue([similarClassified])

    renderAt('/classifieds/old-apartment', '/classifieds/:slug', <ClassifiedDetailPage />)

    expect(await screen.findByText('این آگهی منقضی شده است')).toBeInTheDocument()
    expect(screen.getByText(/آپارتمان قدیمی/)).toBeInTheDocument()
    expect(await screen.findByText('آپارتمان تازه')).toBeInTheDocument()
    expect(screen.getByText('آگهی‌های مشابه در مسکن')).toBeInTheDocument()
  })
})
