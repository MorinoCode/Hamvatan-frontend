import { render } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import { PLACEMENT, type AdPlacement } from '@/constants/adPlacements'
import JobsPage from '@/pages/JobsPage/JobsPage'

// صفحهٔ مشاغل در پایین فقط یک جایگاه تبلیغ دارد. قبلاً `jobs-infeed` هم بلافاصله
// بعد از صفحه‌بندی و پیش از `jobs-bottom` رندر می‌شد و دو کادر تبلیغ پشت سر هم
// در پایین صفحه می‌ساخت؛ این تست جلوی برگشتن آن را می‌گیرد.

vi.mock('@/services/jobsService', () => ({
  fetchJobs: vi.fn(async () => ({
    limit: 20,
    hasMore: false,
    nextCursor: null,
    items: [
      {
        id: 'job-1',
        slug: 'job-1',
        title: 'آگهی آزمون',
        company: 'شرکت آزمون',
        category: 'it',
        type: 'full-time',
        publishedAt: '2026-01-01T00:00:00.000Z',
        summary: 'خلاصهٔ آزمون',
      },
    ],
  })),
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
// جایگاه هر AdSlot را در DOM قابل خواندن می‌کنیم تا ترتیبشان قابل بررسی باشد.
vi.mock('@/components/AdSlot/AdSlot', () => ({
  default: ({ placement }: { placement: AdPlacement }) => (
    <div className="ad-slot" data-placement={placement} />
  ),
}))

describe('جایگاه‌های تبلیغ صفحهٔ مشاغل', () => {
  it('در پایین صفحه فقط یک جایگاه تبلیغ دارد', async () => {
    const { container } = render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter>
          <JobsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const placements = [...container.querySelectorAll<HTMLElement>('[data-placement]')].map(
      (node) => node.dataset.placement,
    )

    expect(placements).toEqual([PLACEMENT.JOBS_TOP, PLACEMENT.JOBS_BOTTOM])
    expect(placements.filter((code) => code === PLACEMENT.JOBS_BOTTOM)).toHaveLength(1)
    expect(Object.values(PLACEMENT)).not.toContain('jobs-infeed')
  })
})
