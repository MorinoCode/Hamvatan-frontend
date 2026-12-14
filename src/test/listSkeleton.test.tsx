import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import NewsPage from '@/pages/NewsPage/NewsPage'
import { createQueryClient } from '@/lib/queryClient'

// بارگذاری اولیهٔ فهرست قبلاً یک لودر کوچک بود و بعد کارت‌ها می‌آمدند؛ همان
// جابه‌جایی ارتفاع (CLS) است. این تست قفل می‌کند که اسکلتون با همان تعداد قاب
// کارت و همان اعلام وضعیت جای لودر را می‌گیرد.

const { fetchNewsMock } = vi.hoisted(() => ({ fetchNewsMock: vi.fn() }))

vi.mock('@/services/newsService', () => ({
  fetchNews: fetchNewsMock,
  fetchNewsItem: vi.fn(),
  fetchNewsCategories: vi.fn(async () => []),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))

describe('اسکلتون هم‌ارتفاع فهرست', () => {
  it('قاب کارت‌ها را تزئینی و وضعیت را برای صفحه‌خوان اعلام می‌کند', () => {
    const { container } = render(<ListSkeleton variant="job" count={4} />)

    expect(container.querySelectorAll('.list-skeleton__card')).toHaveLength(4)
    // قاب‌ها aria-hidden هستند؛ اسکلتون جای محتوا خوانده نمی‌شود.
    expect(container.querySelector('.list-skeleton__grid')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
    expect(screen.getByText('در حال دریافت آگهی‌های کاری…')).toBeVisible()
    // ارتفاع هر قاب از متغیر CSS می‌آید تا با کارت واقعی هم‌اندازه بماند.
    const grid = container.querySelector('.list-skeleton__grid') as HTMLElement
    expect(grid.style.getPropertyValue('--skeleton-card-height')).toBe('218px')
  })

  it('در بارگذاری اولیهٔ فهرست اخبار، اسکلتون جای لودر تمام‌صفحه را می‌گیرد', () => {
    fetchNewsMock.mockReturnValue(new Promise(() => {}))
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter initialEntries={['/news']}>
          <NewsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(document.querySelectorAll('.list-skeleton__card')).toHaveLength(6)
    expect(screen.getByText('در حال دریافت اخبار…')).toBeVisible()
    // لودر تمام‌صفحه (چرخنده + متن) دیگر در مسیر بارگذاری فهرست نیست.
    expect(document.querySelector('.page-loader')).not.toBeInTheDocument()
  })
})
