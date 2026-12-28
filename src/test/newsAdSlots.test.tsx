import { render } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import { PLACEMENT, type AdPlacement } from '@/constants/adPlacements'
import NewsPage from '@/pages/NewsPage/NewsPage'

// جایگاه‌های تبلیغ فهرست اخبار:
//   • یک بنر بالای صفحه، یک بنر پایین صفحه
//   • کارت میان فهرست، دقیقاً داخل شبکهٔ کارت‌ها و بعد از کارت پنجم
// نسخهٔ قبلی میان‌فهرست را بعد از صفحه‌بندی و کنار بنر پایین رندر می‌کرد و دو
// آگهی پشت سر هم می‌ساخت؛ این تست جلوی برگشتن آن و همچنین جابه‌جا شدن کارت را
// می‌گیرد.

const items = Array.from({ length: 6 }, (_, index) => ({ id: `n${index + 1}` }))
const listState = {
  data: { limit: 20, hasMore: false, nextCursor: null, items },
  isPending: false,
  isPlaceholderData: false,
}

vi.mock('@/hooks/useNews', () => ({
  newsKeys: {
    list: (params: unknown) => ['news', 'list', params],
    categories: () => ['news', 'categories'],
    expired: (slug: string) => ['news', 'expired', slug],
  },
  useNewsList: () => listState,
  useNewsCategories: () => ({ data: [] }),
}))
vi.mock('@/hooks/useNextPagePrefetch', () => ({ useNextPagePrefetch: () => {} }))
vi.mock('@/services/newsService', () => ({ fetchNews: vi.fn(async () => ({})) }))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
// کارت‌ها فقط برای سنجش ترتیب، ساده می‌شوند.
vi.mock('@/components/NewsCard/NewsCard', () => ({
  default: ({ item }: { item: { id: string } }) => <article data-card={item.id} />,
}))
// جایگاه هر AdSlot را در DOM قابل خواندن می‌کنیم تا ترتیبشان قابل بررسی باشد.
vi.mock('@/components/AdSlot/AdSlot', () => ({
  default: ({ placement, className }: { placement: AdPlacement; className?: string }) => (
    <div className={`ad-slot ${className ?? ''}`.trim()} data-placement={placement} />
  ),
}))

function renderPage() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <NewsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('جایگاه‌های تبلیغ فهرست اخبار', () => {
  it('کارت میان فهرست داخل شبکه و بعد از کارت پنجم است و بنر پایین یک‌بار می‌آید', () => {
    const { container } = renderPage()

    const order = [...container.querySelectorAll<HTMLElement>('[data-placement], [data-card]')].map(
      (node) => node.dataset.placement ?? node.dataset.card,
    )

    expect(order).toEqual([
      PLACEMENT.NEWS_TOP,
      'n1',
      'n2',
      'n3',
      'n4',
      'n5',
      PLACEMENT.NEWS_INFEED,
      'n6',
      PLACEMENT.NEWS_BOTTOM,
    ])
    expect(order.filter((code) => code === PLACEMENT.NEWS_BOTTOM)).toHaveLength(1)
    // کارت میان فهرست واقعاً داخل شبکهٔ نتایج است، نه بیرون آن و کنار بنر پایین.
    const grid = container.querySelector('#news-results')
    expect(grid?.querySelector(`[data-placement="${PLACEMENT.NEWS_INFEED}"]`)).not.toBeNull()
    expect(grid?.querySelector(`[data-placement="${PLACEMENT.NEWS_BOTTOM}"]`)).toBeNull()
  })

  it('وقتی ۳ تا ۵ خبر وجود دارد، کارت میان فهرست بعد از کارت سوم نمایش داده می‌شود', () => {
    const prev = listState.data.items
    listState.data.items = Array.from({ length: 3 }, (_, index) => ({ id: `n${index + 1}` }))
    try {
      const { container } = renderPage()
      const order = [...container.querySelectorAll<HTMLElement>('[data-placement], [data-card]')].map(
        (node) => node.dataset.placement ?? node.dataset.card,
      )
      expect(order).toEqual([
        PLACEMENT.NEWS_TOP,
        'n1',
        'n2',
        'n3',
        PLACEMENT.NEWS_INFEED,
        PLACEMENT.NEWS_BOTTOM,
      ])
    } finally {
      listState.data.items = prev
    }
  })
})
