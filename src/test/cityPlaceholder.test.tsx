import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import JobsCityPage from '@/pages/JobsCityPage/JobsCityPage'
import BusinessesCityPage from '@/pages/BusinessesCityPage/BusinessesCityPage'

const { useJobsListMock, useBusinessesListMock } = vi.hoisted(() => ({
  useJobsListMock: vi.fn(),
  useBusinessesListMock: vi.fn(),
}))

vi.mock('@/hooks/useJobs', () => ({
  useJobsList: useJobsListMock,
  useJobCategories: () => ({ data: { categories: [], locations: [] } }),
  jobKeys: { list: (params: unknown) => ['jobs', params], item: (slug: string) => ['job', slug] },
}))
vi.mock('@/hooks/useBusinesses', () => ({
  useBusinessesList: useBusinessesListMock,
  useBusinessCategories: () => ({ data: { categories: [], locations: [] } }),
  businessKeys: { list: (params: unknown) => ['businesses', params], item: (slug: string) => ['business', slug] },
}))
vi.mock('@/services/jobsService', () => ({ fetchJobs: vi.fn() }))
vi.mock('@/services/businessesService', () => ({ fetchBusinesses: vi.fn() }))

const job = {
  id: 'j1',
  slug: 'j1',
  title: 'شغل',
  company: 'شرکت',
  category: 'it',
  type: 'full-time',
  publishedAt: '2026-01-01T00:00:00.000Z',
}
const business = { id: 'b1', slug: 'b1', name: 'کسب‌وکار', category: 'services' }

function renderAt(element: React.ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{element}</MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('city placeholder state', () => {
  it('JobsCityPage در حالت placeholder شمارش/نمونه را پنهان و grid را در حال تازه‌سازی نشان می‌دهد', () => {
    useJobsListMock.mockReturnValue({
      data: { items: [job], total: 9, hasMore: false, nextCursor: null },
      isPlaceholderData: true,
      isPending: false,
    })
    renderAt(<JobsCityPage />)
    expect(screen.getByText('شغل')).toBeInTheDocument()
    const grid = document.getElementById('city-jobs-results')!
    expect(grid.className).toContain('is-refreshing')
    expect(grid).toHaveAttribute('aria-busy', 'true')
  })

  it('BusinessesCityPage در حالت placeholder همین رفتار را دارد', () => {
    useBusinessesListMock.mockReturnValue({
      data: { items: [business], total: 4, hasMore: false, nextCursor: null },
      isPlaceholderData: true,
      isPending: false,
    })
    renderAt(<BusinessesCityPage />)
    expect(screen.getByText('کسب‌وکار')).toBeInTheDocument()
    const grid = document.getElementById('city-businesses-results')!
    expect(grid.className).toContain('is-refreshing')
    expect(grid).toHaveAttribute('aria-busy', 'true')
  })
})
