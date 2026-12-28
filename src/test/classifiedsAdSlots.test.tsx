import { render } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/queryClient'
import { PLACEMENT, type AdPlacement } from '@/constants/adPlacements'
import ClassifiedsPage from '@/pages/ClassifiedsPage/ClassifiedsPage'

// جایگاه‌های تبلیغ فهرست آگهی‌های متفرقه: یک بنر بالا، یک بنر پایین و یک کارت
// میان فهرست داخل شبکه و بعد از کارت پنجم. نسخهٔ قبلی میان‌فهرست را بعد از
// صفحه‌بندی و کنار بنر پایین رندر می‌کرد و دو کادر تبلیغ پشت سر هم می‌ساخت.

const items = Array.from({ length: 6 }, (_, index) => ({ id: `c${index + 1}` }))
const listState = {
  data: { limit: 20, hasMore: false, nextCursor: null, items },
  isPending: false,
  isPlaceholderData: false,
}

vi.mock('@/hooks/useClassifieds', () => ({
  classifiedKeys: {
    list: (params: unknown) => ['classifieds', 'list', params],
    expired: (slug: string) => ['classifieds', 'expired', slug],
  },
  useClassifiedsList: () => listState,
  useClassifiedCategories: () => ({
    data: {
      categories: [
        { slug: 'market', label: 'خرید و فروش' },
        { slug: 'services', label: 'خدمات' },
      ],
      locations: [],
    },
    isPending: false,
  }),
}))
vi.mock('@/hooks/useNextPagePrefetch', () => ({ useNextPagePrefetch: () => {} }))
vi.mock('@/services/classifiedsService', () => ({
  fetchClassifieds: vi.fn(async () => ({})),
  createClassifiedAd: vi.fn(),
}))
vi.mock('@/services/adsService', () => ({
  fetchAdsBoard: vi.fn(async () => ({})),
  trackAdClick: vi.fn(),
  trackAdImpression: vi.fn(),
}))
vi.mock('@/components/ClassifiedCard/ClassifiedCard', () => ({
  default: ({ item }: { item: { id: string } }) => <article data-card={item.id} />,
}))
vi.mock('@/components/AdSlot/AdSlot', () => ({
  default: ({ placement, className }: { placement: AdPlacement; className?: string }) => (
    <div className={`ad-slot ${className ?? ''}`.trim()} data-placement={placement} />
  ),
}))

describe('جایگاه‌های تبلیغ فهرست آگهی‌های متفرقه', () => {
  it('کارت میان فهرست داخل شبکه و بعد از کارت پنجم است و بنر پایین یک‌بار می‌آید', () => {
    const { container } = render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter>
          <ClassifiedsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const order = [...container.querySelectorAll<HTMLElement>('[data-placement], [data-card]')].map(
      (node) => node.dataset.placement ?? node.dataset.card,
    )

    expect(order).toEqual([
      PLACEMENT.CLASSIFIEDS_TOP,
      'c1',
      'c2',
      'c3',
      'c4',
      'c5',
      PLACEMENT.CLASSIFIEDS_INFEED,
      'c6',
      PLACEMENT.CLASSIFIEDS_BOTTOM,
    ])
    expect(order.filter((code) => code === PLACEMENT.CLASSIFIEDS_BOTTOM)).toHaveLength(1)
    const grid = container.querySelector('#classifieds-results')
    expect(grid?.querySelector(`[data-placement="${PLACEMENT.CLASSIFIEDS_INFEED}"]`)).not.toBeNull()
    expect(grid?.querySelector(`[data-placement="${PLACEMENT.CLASSIFIEDS_BOTTOM}"]`)).toBeNull()
  })

  it('وقتی ۳ تا ۵ آگهی وجود دارد، کارت میان فهرست بعد از کارت سوم نمایش داده می‌شود', () => {
    const prev = listState.data.items
    listState.data.items = Array.from({ length: 3 }, (_, index) => ({ id: `c${index + 1}` }))
    try {
      const { container } = render(
        <QueryClientProvider client={createQueryClient()}>
          <MemoryRouter>
            <ClassifiedsPage />
          </MemoryRouter>
        </QueryClientProvider>,
      )
      const order = [...container.querySelectorAll<HTMLElement>('[data-placement], [data-card]')].map(
        (node) => node.dataset.placement ?? node.dataset.card,
      )
      expect(order).toEqual([
        PLACEMENT.CLASSIFIEDS_TOP,
        'c1',
        'c2',
        'c3',
        PLACEMENT.CLASSIFIEDS_INFEED,
        PLACEMENT.CLASSIFIEDS_BOTTOM,
      ])
    } finally {
      listState.data.items = prev
    }
  })
})
