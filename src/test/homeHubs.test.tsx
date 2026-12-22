import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

// صفحهٔ اصلی از سرویس‌های شبکه پر می‌شود؛ اینجا فقط نوار چهار بخش سایت مهم است.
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
vi.mock('@/hooks/useAds', () => ({ useAds: vi.fn(() => ({ data: [], isLoading: false })) }))
vi.mock('@/hooks/useAdImpression', () => ({ useAdImpression: vi.fn(() => vi.fn()) }))
vi.mock('@/services/adsService', () => ({ trackAdClick: vi.fn() }))
vi.mock('@/components/ResponsiveImage/ResponsiveImage', () => ({
  default: ({ src, alt, loading, decoding, width, height }: { src: string; alt: string; loading?: 'lazy' | 'eager'; decoding?: 'async' | 'auto' | 'sync'; width?: number; height?: number }) => (
    <img src={src} alt={alt} loading={loading ?? 'lazy'} decoding={decoding ?? 'async'} width={width} height={height} />
  ),
}))

import HomePage from '@/pages/HomePage/HomePage'

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('نوار چهار بخش صفحهٔ اصلی', () => {
  it('هر چهار بخش را با عنوان فارسی و مقصد واقعی نشان می‌دهد', () => {
    renderHome()

    const nav = screen.getByRole('navigation', { name: 'بخش‌های سایت' })
    const links = [...nav.querySelectorAll('a')]

    expect(links.map((link) => link.textContent?.trim().slice(0, 40))).toHaveLength(4)
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/news',
      '/businesses',
      '/jobs',
      '/classifieds',
    ])
    expect(nav).toHaveTextContent('اخبار')
    expect(nav).toHaveTextContent('خبرهای سوئد به فارسی')
    expect(nav).toHaveTextContent('کسب‌وکار')
    expect(nav).toHaveTextContent('معرفی کسب‌وکارهای ایرانیان')
    expect(nav).toHaveTextContent('کاریابی')
    expect(nav).toHaveTextContent('آگهی‌های کاری و استخدام')
    expect(nav).toHaveTextContent('متفرقه')
    expect(nav).toHaveTextContent('خانه، خرید و فروش و خدمات')
  })

  it('نوار بخش‌ها بعد از هیرو و پیش از فهرست اخبار می‌آید', () => {
    const { container } = renderHome()

    const children = [...container.querySelector('.home')!.children]
    const hubIndex = children.findIndex((node) => node.classList.contains('home__hubs'))
    const firstSection = children.findIndex((node) => node.matches('section.section'))

    expect(hubIndex).toBeGreaterThan(0)
    expect(hubIndex).toBeLessThan(firstSection)
  })
})
