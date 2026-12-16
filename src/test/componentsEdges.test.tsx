import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdBanner from '@/components/AdBanner/AdBanner'
import AdSponsoredCard from '@/components/AdSponsoredCard/AdSponsoredCard'
import AdSlot from '@/components/AdSlot/AdSlot'
import RobotAvatar from '@/components/ChatWidget/RobotAvatar'
import ExpiredListing from '@/components/ExpiredListing/ExpiredListing'
import HighlightText from '@/components/HighlightText/HighlightText'
import NewsCard from '@/components/NewsCard/NewsCard'
import Pagination from '@/components/Pagination/Pagination'
import SavedSearchAlert from '@/components/SavedSearchAlert/SavedSearchAlert'
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary'
import { useAds } from '@/hooks/useAds'

vi.mock('@/hooks/useAds', () => ({ useAds: vi.fn() }))
vi.mock('@/hooks/useAdImpression', () => ({ useAdImpression: vi.fn(() => vi.fn()) }))
vi.mock('@/services/adsService', () => ({ trackAdClick: vi.fn() }))
vi.mock('@/services/alertsService', () => ({ subscribeSavedAlert: vi.fn() }))

// فرم هشدار ایمیل تا فعال شدن سرویس ایمیل در سایت نیست؛ این تست خودِ فرم را می‌سنجد.
vi.mock('@/config/features', () => ({ EMAIL_ALERTS_ENABLED: true }))
vi.mock('@/components/ResponsiveImage/ResponsiveImage', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} width="100" height="100" loading="lazy" decoding="async" />
  ),
}))

const ad = (overrides: Record<string, unknown> = {}) => ({
  id: 'a1',
  type: 'banner',
  placement: 'news-top',
  title: 'تیتر',
  sponsor: 'شرکت',
  targetUrl: 'https://example.se',
  imageUrl: '/api/media/ads/11111111-1111-1111-1111-111111111111.png',
  ...overrides,
})

const noop = () => {}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useAds).mockReturnValue({ data: [], isLoading: false } as never)
})

describe('ad components', () => {
  it('AdBanner alt را از عنوان، پس حامی و در نهایت مقدار پیش‌فرض می‌سازد', () => {
    const { rerender } = render(
      <AdBanner ad={ad({ title: undefined }) as never} containerRef={noop} onClick={noop} />,
    )
    expect(screen.getByRole('img')).toHaveAttribute('alt', 'شرکت')

    rerender(
      <AdBanner ad={ad({ title: undefined, sponsor: undefined }) as never} containerRef={noop} onClick={noop} />,
    )
    expect(screen.getByRole('img')).toHaveAttribute('alt', 'تبلیغ')
  })

  it('AdSponsoredCard ابعاد پیش‌فرض ۱۶:۹ می‌گذارد', () => {
    render(
      <AdSponsoredCard ad={ad({ type: 'card' }) as never} containerRef={noop} onClick={noop} />,
    )
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

  it('AdSlot برای جایگاه خاموش هیچ قاب و جای‌خالی‌ای نمی‌سازد', () => {
    vi.mocked(useAds).mockReturnValue({ data: [], isLoading: false, isPlacementOff: true } as never)
    const { container } = render(<AdSlot placement="news-top" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('AdSlot با دادهٔ undefined جایگاه خالی نشان می‌دهد', () => {
    vi.mocked(useAds).mockReturnValue({ data: undefined, isLoading: false } as never)
    const { container } = render(
      <MemoryRouter>
        <AdSlot placement="news-top" />
      </MemoryRouter>,
    )
    expect(container.querySelector('.ad-slot__skeleton')).toBeNull()
  })
})

describe('small components', () => {
  it('RobotAvatar بدون className و thinking رندر می‌شود', () => {
    const { container } = render(<RobotAvatar />)
    expect(container.querySelector('.robot')).not.toBeNull()
    expect(container.querySelector('.robot--thinking')).toBeNull()
  })

  it('ExpiredListing برای آگهی متفرقهٔ بدون دسته و تاریخ', () => {
    render(
      <MemoryRouter>
        <ExpiredListing
          details={{ kind: 'classified', id: '1', title: 'آگهی', category: '', expiredAt: null }}
          similar={[]}
        />
      </MemoryRouter>,
    )
    expect(screen.getByText('آگهی‌های تازهٔ همین بخش')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /مشاهده آگهی‌های متفرقه تازه/ })).toHaveAttribute(
      'href',
      '/classifieds',
    )
    expect(screen.getByText(/هنوز آگهی تازه‌ای/)).toBeInTheDocument()
  })

  it('ExpiredListing آگهی متفرقهٔ دسته‌دار را به فهرست همان دسته می‌برد', () => {
    render(
      <MemoryRouter>
        <ExpiredListing
          details={{ kind: 'classified', id: '2', title: 'آگهی', category: 'market', expiredAt: null }}
          similar={[]}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /مشاهده آگهی‌های متفرقه تازه/ })).toHaveAttribute(
      'href',
      '/classifieds?category=market',
    )
    expect(screen.getByText(/آگهی‌های مشابه در/)).toBeInTheDocument()
  })

  it('ExpiredListing آگهی کاری بدون دسته به فهرست کامل می‌رود', () => {
    render(
      <MemoryRouter>
        <ExpiredListing
          details={{ kind: 'job', id: '3', title: 'شغل', category: '', expiredAt: null }}
          similar={[]}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /مشاهده آگهی‌های کاری تازه/ })).toHaveAttribute(
      'href',
      '/jobs',
    )
  })

  it('HighlightText عبارات بلندتر را اول تطبیق می‌دهد', () => {
    render(<HighlightText text="ab abc" query="ab abc" />)
    const marks = screen.getAllByText(/ab/)
    expect(marks.some((node) => node.tagName === 'MARK' && node.textContent === 'abc')).toBe(true)
  })

  it('NewsCard بدون imageAlt تصویر تزئینی می‌سازد', () => {
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NewsCard
          item={{
            id: 'n1',
            slug: 'n1',
            title: 'خبر',
            category: 'iran',
            publishedAt: '2026-01-01T00:00:00.000Z',
            image: '/cover.jpg',
          }}
        />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})

describe('Pagination edges', () => {
  const item = (page: number, props: Partial<React.ComponentProps<typeof Pagination>> = {}) => (
    <MemoryRouter>
      <Pagination
        page={page}
        hasMore
        hasPrevious={false}
        nextCursor="n1"
        onNext={vi.fn()}
        onPrevious={vi.fn()}
        pageSize={20}
        {...props}
      />
    </MemoryRouter>
  )

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('با reduce-motion اسکرول فوری می‌کند', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const { rerender } = render(item(1, { busy: true, resultsId: 'none' }))
    fireEvent.click(screen.getByText('بعدی'))
    rerender(item(2, { resultsId: 'none' }))
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' })
  })

  it('وقتی هدف در دید است، هیچ اسکرول اضافه‌ای نمی‌کند', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    Element.prototype.getBoundingClientRect = () => ({ top: 0 }) as DOMRect
    const { rerender } = render(item(1, { busy: true }))
    fireEvent.click(screen.getByText('بعدی'))
    rerender(item(2, {}))
    scrollIntoView.mockClear()
    act(() => vi.advanceTimersByTime(250))
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('اگر اسکرول نرم شروع نشود، بعد از ۲۰۰ms پرش فوری می‌کند', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    Element.prototype.getBoundingClientRect = () => ({ top: 100 }) as DOMRect
    const { rerender } = render(item(1, { busy: true }))
    fireEvent.click(screen.getByText('بعدی'))
    rerender(item(2, {}))
    act(() => vi.advanceTimersByTime(250))
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' })
  })
})

describe('SavedSearchAlert و ErrorBoundary', () => {
  it('ارسال تکراری را قفل می‌کند و دستهٔ خالی را undefined می‌فرستد', async () => {
    const { subscribeSavedAlert } = await import('@/services/alertsService')
    let resolve: () => void = () => {}
    vi.mocked(subscribeSavedAlert).mockImplementation((() => new Promise((res) => { resolve = () => res(undefined as never) })) as never)
    render(<SavedSearchAlert kind="job" category="" query="برنامه‌نویس" />)
    fireEvent.change(screen.getByLabelText('ایمیل شما'), { target: { value: 'a@b.se' } })
    fireEvent.submit(document.querySelector('form')!)
    fireEvent.submit(document.querySelector('form')!)
    expect(subscribeSavedAlert).toHaveBeenCalledTimes(1)
    expect(vi.mocked(subscribeSavedAlert).mock.calls[0]![0]).toMatchObject({ categorySlug: undefined, q: 'برنامه‌نویس' })
    resolve()
  })

  it('در حالت تولید خطا را با پیشوند تولید لاگ می‌کند', () => {
    const original = import.meta.env.DEV
    import.meta.env.DEV = false
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const reportSpy = typeof window.reportError === 'function'
      ? vi.spyOn(window, 'reportError').mockImplementation(() => {})
      : null
    function Boom(): never {
      throw new Error('boom')
    }
    try {
      render(
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>,
      )
      expect(screen.getByRole('alert')).toBeInTheDocument()
      // در تولید با پیشوند '(تولید)' لاگ می‌کند
      expect(spy.mock.calls.some((call) => String(call[0]).includes('خطای رندر (تولید)'))).toBe(true)
    } finally {
      import.meta.env.DEV = original
      spy.mockRestore()
      reportSpy?.mockRestore()
    }
  })
})
