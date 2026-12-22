import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ad } from '@/types'

// صفحهٔ اصلی از سرویس‌های شبکه پر می‌شود؛ اینجا فقط ساختار تبلیغ مهم است، پس
// فهرست‌ها خالی و تبلیغ‌ها از useAds کنترل می‌شوند.
vi.mock('@/hooks/useNews', () => ({
  useNewsList: () => ({ data: { items: [] }, isLoading: false }),
  useNewsCategories: () => ({ data: [] }),
}))
vi.mock('@/hooks/useJobs', () => ({
  useJobsList: () => ({ data: { items: [] }, isLoading: false }),
}))
vi.mock('@/hooks/useClassifieds', () => ({
  useClassifiedsList: () => ({ data: { items: [] }, isLoading: false }),
}))
vi.mock('@/hooks/useBusinesses', () => ({
  useBusinessesList: () => ({ data: { items: [] }, isLoading: false }),
}))
vi.mock('@/hooks/useBusinessDetailPrefetch', () => ({
  useBusinessDetailPrefetch: () => ({ onHover: () => {}, onPress: () => {} }),
}))
vi.mock('@/hooks/useNewsDetailPrefetch', () => ({ useNewsDetailPrefetch: () => vi.fn() }))
vi.mock('@/hooks/useAds', () => ({ useAds: vi.fn() }))
vi.mock('@/hooks/useAdImpression', () => ({ useAdImpression: vi.fn(() => vi.fn()) }))
vi.mock('@/services/adsService', () => ({ trackAdClick: vi.fn() }))
vi.mock('@/components/ResponsiveImage/ResponsiveImage', () => ({
  default: ({ src, alt, loading, decoding, width, height }: { src: string; alt: string; loading?: 'lazy' | 'eager'; decoding?: 'async' | 'auto' | 'sync'; width?: number; height?: number }) => (
    <img src={src} alt={alt} loading={loading ?? 'lazy'} decoding={decoding ?? 'async'} width={width} height={height} />
  ),
}))

import { useAds } from '@/hooks/useAds'
import HomePage from '@/pages/HomePage/HomePage'

const banner = (placement: string) =>
  ({
    id: `ad-${placement}`,
    type: 'banner',
    placement,
    title: 'بنر تست',
    sponsor: 'اسپانسر تست',
    imageUrl: 'https://img.example/banner.jpg',
    imageWidth: 970,
    imageHeight: 250,
    targetUrl: 'https://example.se',
  }) as unknown as Ad

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

/**
 * ترتیب فرزندان صفحهٔ اصلی: هیرو، بخش اخبار، اسلات تبلیغ، آگهی‌های کاری،
 * آگهی‌های متفرقه. جایگاه تبلیغ باید بین دو بخش اول باشد.
 */
function layout(container: HTMLElement) {
  const home = container.querySelector('.home')
  if (!home) throw new Error('ریشهٔ صفحهٔ اصلی پیدا نشد')
  const children = [...home.children]
  const slotIndex = children.findIndex((node) => node.classList.contains('ad-slot'))
  const sectionIndexes = children
    .map((node, index) => (node.matches('section.section') ? index : -1))
    .filter((index) => index >= 0)
  return { children, slotIndex, sectionIndexes }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAds).mockReturnValue({ data: [], isLoading: false } as never)
})

describe('چیدمان تبلیغ صفحهٔ اصلی', () => {
  it('کل صفحه دقیقاً یک جایگاه دارد: بعد از اخبار و پیش از آگهی‌های کاری', () => {
    const { container } = renderHome()

    // نه بنر بالای صفحه، نه بنر پایین/فوتر: تنها اسلات صفحه همین یکی است.
    expect(container.querySelectorAll('.ad-slot')).toHaveLength(1)

    const { children, slotIndex, sectionIndexes } = layout(container)
    expect(sectionIndexes).toHaveLength(4)
    // اسلات بلافاصله بعد از بخش اخبار و پیش از بخش آگهی‌های کاری است.
    expect(slotIndex).toBe(sectionIndexes[0]! + 1)
    expect(slotIndex).toBeLessThan(sectionIndexes[1]!)
    expect(children[sectionIndexes[0]!]!.textContent).toContain('آخرین اخبار سوئد')
    expect(children[sectionIndexes[1]!]!.textContent).toContain('آگهی‌های کاری')
    expect(children[slotIndex]!.querySelectorAll('.ad-placeholder')).toHaveLength(1)
  })

  it('با تبلیغ رزروشده هم کل صفحه فقط یک بنر، بین اخبار و آگهی‌های کاری، نشان می‌دهد', () => {
    vi.mocked(useAds).mockImplementation((placement) => ({
      data: placement === 'home-hero' ? [banner('home-hero')] : [],
      isLoading: false,
    }) as never)

    const { container } = renderHome()

    expect(container.querySelectorAll('.ad-slot')).toHaveLength(1)

    const { children, slotIndex, sectionIndexes } = layout(container)
    expect(slotIndex).toBe(sectionIndexes[0]! + 1)
    expect(slotIndex).toBeLessThan(sectionIndexes[1]!)
    expect(children[slotIndex]!.querySelectorAll('.ad-banner')).toHaveLength(1)
    expect(children[slotIndex]!.querySelectorAll('.ad-placeholder')).toHaveLength(0)
  })

  it('صفحه فقط جایگاه‌های موجود را درخواست می‌کند، نه جایگاه بازنشستهٔ میان‌محتوا', () => {
    renderHome()

    const requested = vi.mocked(useAds).mock.calls.map(([placement]) => placement)
    expect(requested).toEqual(['home-hero'])
    expect(requested).not.toContain('home-infeed')
    expect(requested).not.toContain('home-bottom')
  })
})
