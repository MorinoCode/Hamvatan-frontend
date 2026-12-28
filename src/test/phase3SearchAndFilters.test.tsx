import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SearchPage from '@/pages/SearchPage/SearchPage'
import JobsPage from '@/pages/JobsPage/JobsPage'
import ClassifiedsPage from '@/pages/ClassifiedsPage/ClassifiedsPage'
import { apiClient } from '@/services/apiClient'
import * as searchService from '@/services/searchService'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Phase 3: SearchPage و فیلترهای پیشرفتهٔ Jobs و Classifieds', () => {
  it('SearchPage نتایج چهار بخش را نمایش می‌دهد و با تب‌ها فیلتر می‌کند', async () => {
    const spy = vi.spyOn(searchService, 'fetchGlobalSearch').mockResolvedValue({
      q: 'استکهلم',
      limit: 8,
      total: 2,
      news: [
        {
          id: '1',
          slug: 'stockholm-news',
          title: 'خبر مهم استکهلم',
          category: 'sweden',
          publishedAt: '2026-12-01T10:00:00Z',
        },
      ],
      jobs: [
        {
          id: '2',
          slug: 'stockholm-dev',
          title: 'برنامه‌نویس استکهلم',
          company: 'شرکت تست',
          category: 'it',
          city: 'stockholm',
          type: 'full-time',
          isRemote: true,
          publishedAt: '2026-12-01T10:00:00Z',
        },
      ],
      classifieds: [],
      businesses: [],
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/search?q=استکهلم']}>
          <Routes>
            <Route path="/search" element={<SearchPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => expect(spy).toHaveBeenCalledWith('استکهلم', 8, expect.any(Object)))
    expect(await screen.findByText(/خبر مهم/)).toBeInTheDocument()
    expect(screen.getByText(/برنامه‌نویس/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /کاریابی/ }))
    expect(screen.queryByText(/خبر مهم/)).not.toBeInTheDocument()
    expect(screen.getByText(/برنامه‌نویس/)).toBeInTheDocument()

    // جست‌وجوی جدید باید تب فعال را به «همه» برگرداند تا کاربر روی تب خالی گیر نکند
    spy.mockResolvedValueOnce({
      q: 'مالمو',
      limit: 8,
      total: 1,
      news: [
        {
          id: '9',
          slug: 'malmo-news',
          title: 'خبر تازه مالمو',
          category: 'sweden',
          publishedAt: '2026-12-02T10:00:00Z',
        },
      ],
      jobs: [],
      classifieds: [],
      businesses: [],
    })
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'مالمو' } })
    fireEvent.submit(screen.getByRole('search'))

    expect(await screen.findByText(/خبر تازه/)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /همه/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('SearchPage هنگام خطا دکمهٔ تلاش دوباره نمایش می‌دهد و دوباره واکشی می‌کند', async () => {
    const spy = vi
      .spyOn(searchService, 'fetchGlobalSearch')
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({
        q: 'گوتنبرگ',
        limit: 8,
        total: 0,
        news: [],
        jobs: [],
        classifieds: [],
        businesses: [],
      })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/search?q=گوتنبرگ']}>
          <Routes>
            <Route path="/search" element={<SearchPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const retryBtn = await screen.findByRole('button', { name: /تلاش دوباره/ })
    fireEvent.click(retryBtn)

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
  })

  it('JobsPage پارامترهای employmentType و remote را به /jobs می‌فرستد', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.startsWith('/jobs')) return { items: [], hasMore: false, nextCursor: null, limit: 20 }
      if (path.startsWith('/taxonomy')) return { categories: [], locations: [] }
      return { items: [] }
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/jobs?employmentType=part-time&remote=1']}>
          <JobsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      const call = getSpy.mock.calls.find(([p]) => String(p) === '/jobs')
      expect(call?.[1]).toMatchObject({
        params: expect.objectContaining({ employmentType: 'part-time', remote: '1' }),
      })
    })
  })

  it('ClassifiedsPage پارامترهای priceType و sort را به /classifieds می‌فرستد', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.startsWith('/classifieds')) return { items: [], hasMore: false, nextCursor: null, limit: 20 }
      if (path.startsWith('/taxonomy')) return { categories: [], locations: [] }
      return { items: [] }
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/classifieds?priceType=free&sort=price_asc']}>
          <ClassifiedsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      const call = getSpy.mock.calls.find(([p]) => String(p) === '/classifieds')
      expect(call?.[1]).toMatchObject({
        params: expect.objectContaining({ priceType: 'free', sort: 'price_asc' }),
      })
    })
  })
})
