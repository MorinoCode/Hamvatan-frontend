import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Ad } from '@/types'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/useAds', () => ({ useAds: vi.fn() }))
vi.mock('@/hooks/useAdImpression', () => ({ useAdImpression: vi.fn(() => vi.fn()) }))
vi.mock('@/services/adsService', () => ({ trackAdClick: vi.fn() }))
vi.mock('@/components/ResponsiveImage/ResponsiveImage', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} width="100" height="100" loading="lazy" decoding="async" />
  ),
}))

import { useAds } from '@/hooks/useAds'
import { useAdImpression } from '@/hooks/useAdImpression'
import { trackAdClick } from '@/services/adsService'
import AdSlot from '@/components/AdSlot/AdSlot'
import AdBanner from '@/components/AdBanner/AdBanner'
import AdTextLink from '@/components/AdTextLink/AdTextLink'
import AdSponsoredCard from '@/components/AdSponsoredCard/AdSponsoredCard'
import AdPlaceholder from '@/components/AdPlaceholder/AdPlaceholder'

const ad = (overrides: Record<string, unknown> = {}) => ({
  id: 'a1',
  type: 'banner',
  placement: 'news-top',
  title: 'تیتر تبلیغ',
  sponsor: 'شرکت',
  targetUrl: 'https://example.se',
  imageUrl: 'https://img/1.jpg',
  imageWidth: 800,
  imageHeight: 600,
  ...overrides,
}) as unknown as Ad

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAds).mockReturnValue({ data: [], isLoading: false } as never)
})

describe('AdSlot', () => {
  it('حین بارگذاری اسکلت خالی نشان می‌دهد', () => {
    vi.mocked(useAds).mockReturnValue({ data: [], isLoading: true } as never)
    const { container } = render(<AdSlot placement="news-top" />)
    expect(container.querySelector('.ad-slot__skeleton')).not.toBeNull()
    expect(screen.queryByLabelText('جایگاه تبلیغات')).not.toBeInTheDocument()
  })

  it('بدون آگهی جایگاه خالی را نشان می‌دهد', () => {
    const { container } = render(
      <MemoryRouter>
        <AdSlot placement={"unknown-place" as never} />
      </MemoryRouter>,
    )
    expect(container.querySelector('.ad-slot__skeleton')).toBeNull()
    expect(screen.getByLabelText('جایگاه تبلیغات')).toBeInTheDocument()
  })

  it('بدون آگهی و با showPlaceholder=false هیچ قابی (و فضای خالی) نمی‌گذارد', () => {
    const { container } = render(<AdSlot placement="news-top" showPlaceholder={false} />)
    expect(container.querySelector('.ad-slot')).toBeNull()
  })

  it('آگهی‌های ناسازگار با فرمت جایگاه و بدون شناسه را دور می‌ریزد', () => {
    vi.mocked(useAds).mockReturnValue({
      data: [ad({ id: '' }), ad({ type: 'text-link' })],
      isLoading: false,
    } as never)
    const { container } = render(
      <MemoryRouter>
        <AdSlot placement="news-top" />
      </MemoryRouter>,
    )
    expect(container.querySelector('.ad-banner')).toBeNull()
    expect(screen.getByLabelText('جایگاه تبلیغات')).toBeInTheDocument()
  })

  it('هر سه نوع آگهی را رندر می‌کند و نوع ناشناخته را نادیده می‌گیرد', () => {
    vi.mocked(useAds).mockReturnValue({
      data: [
        ad(),
        ad({ id: 's1', type: 'sponsored-card', title: 'کارت' }),
        ad({ id: 't1', type: 'text-link', title: 'لینک' }),
        ad({ id: 'x1', type: 'weird' }),
      ],
      isLoading: false,
    } as never)
    // جایگاه ناشناخته محدودیت قالب ندارد؛ هر سه نوع باید رندر شوند.
    const { container } = render(<AdSlot placement={"nope" as never} priority />)
    expect(container.querySelectorAll('.ad-banner')).toHaveLength(1)
    expect(container.querySelector('.ad-card')).not.toBeNull()
    expect(container.querySelector('.ad-text-link')).not.toBeNull()
  })

  it('کلیک روی آگهی را ردیابی می‌کند', () => {
    vi.mocked(useAds).mockReturnValue({ data: [ad()], isLoading: false } as never)
    render(<AdSlot placement="news-top" />)
    fireEvent.click(screen.getByLabelText('تبلیغ شرکت'))
    expect(trackAdClick).toHaveBeenCalledWith('a1', 'news-top')
  })

  it('برای جایگاه ناشناخته limit را هم به useAds می‌دهد', () => {
    vi.mocked(useAds).mockReturnValue({ data: [ad()], isLoading: false } as never)
    render(
      <MemoryRouter>
        <AdSlot placement="news-top" limit={2} className="extra" />
      </MemoryRouter>,
    )
    expect(useAds).toHaveBeenCalledWith('news-top', { limit: 2 })
    expect(document.querySelector('.ad-slot')?.className).toContain('extra')
    expect(useAdImpression).toHaveBeenCalled()
  })
})

describe('AdBanner', () => {
  it('تصویر، برچسب و لینک را با priority رندر می‌کند', () => {
    render(<AdBanner ad={ad()} containerRef={() => {}} onClick={() => {}} priority />)
    expect(screen.getByAltText('تیتر تبلیغ')).toHaveAttribute('src', 'https://img/1.jpg')
    expect(screen.getByLabelText('تبلیغ شرکت')).toHaveAttribute('rel', 'sponsored noopener noreferrer')
    expect(screen.getByText('تبلیغ')).toBeInTheDocument()
  })

  it('بدون تصویر متن جایگزین و بدون لینک div می‌دهد', () => {
    const { container } = render(
      <AdBanner
        ad={ad({ imageUrl: null, sponsor: null, targetUrl: '', title: null })}
        containerRef={() => {}}
        onClick={() => {}}
      />,
    )
    expect(container.querySelector('.ad-banner__fallback')).toHaveTextContent('تبلیغ')
    expect(container.querySelector('a')).toBeNull()
    expect(screen.getByLabelText('تبلیغ')).toBeInTheDocument()
  })
})

describe('AdTextLink', () => {
  it('لینک با اسپانسر را رندر می‌کند', () => {
    render(<AdTextLink ad={ad({ type: 'text-link' })} containerRef={() => {}} onClick={vi.fn()} />)
    expect(screen.getByText('شرکت')).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://example.se')
  })

  it('بدون لینک و بدون عنوان، متن پیش‌فرض می‌دهد', () => {
    const { container } = render(
      <AdTextLink
        ad={ad({ targetUrl: '', title: null, sponsor: null })}
        containerRef={() => {}}
        onClick={vi.fn()}
      />,
    )
    expect(container.querySelector('a')).toBeNull()
    expect(screen.getByText('تبلیغ', { selector: '.ad-text-link__title' })).toBeInTheDocument()
  })
})

describe('AdSponsoredCard', () => {
  it('کارت کامل با تصویر، توضیح و CTA را رندر می‌کند', () => {
    render(
      <AdSponsoredCard
        ad={ad({ type: 'sponsored-card', description: 'توضیح', ctaLabel: 'بخرید' })}
        containerRef={() => {}}
        onClick={vi.fn()}
      />,
    )
    expect(screen.getByAltText('تیتر تبلیغ')).toBeInTheDocument()
    expect(screen.getByText('توضیح')).toBeInTheDocument()
    expect(screen.getByText('بخرید')).toBeInTheDocument()
    expect(screen.getByText('شرکت')).toBeInTheDocument()
  })

  it('بدون لینک، عنوان span و بدون CTA و تصویر می‌شود', () => {
    const { container } = render(
      <AdSponsoredCard
        ad={ad({
          type: 'sponsored-card',
          targetUrl: '',
          imageUrl: '',
          title: null,
          sponsor: null,
          description: '',
        })}
        containerRef={() => {}}
        onClick={vi.fn()}
      />,
    )
    expect(container.querySelector('.ad-card__image')).toBeNull()
    expect(container.querySelector('.ad-card__description')).toBeNull()
    expect(container.querySelector('.ad-card__cta')).toBeNull()
    expect(container.querySelector('.ad-card__title span')).toHaveTextContent('تبلیغ')
  })

  it('CTA پیش‌فرض را وقتی برچسب ندارد نشان می‌دهد', () => {
    render(
      <AdSponsoredCard ad={ad({ type: 'sponsored-card' })} containerRef={() => {}} onClick={vi.fn()} />,
    )
    expect(screen.getByText('اطلاعات بیشتر')).toBeInTheDocument()
  })
})

describe('AdPlaceholder', () => {
  it('برای جایگاه شناخته‌شده برچسب آن را می‌آورد', () => {
    render(
      <MemoryRouter>
        <AdPlaceholder placement="news-top" />
      </MemoryRouter>,
    )
    expect(screen.getByText(/بنر بالای فهرست اخبار/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'سفارش تبلیغ' })).toBeInTheDocument()
  })

  it('برای جایگاه ناشناخته متن بدون برچسب می‌سازد', () => {
    render(
      <MemoryRouter>
        <AdPlaceholder placement={"nope" as never} />
      </MemoryRouter>,
    )
    expect(screen.getByText(/برای رزرو همین جایگاه/).textContent).not.toContain('—')
  })
})
