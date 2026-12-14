import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ErrorBoundary from '@/components/ErrorBoundary/ErrorBoundary'
import NewsCard from '@/components/NewsCard/NewsCard'
import { useNewsDetailPrefetch } from '@/hooks/useNewsDetailPrefetch'
import { newsKeys } from '@/hooks/useNews'
import { createQueryClient } from '@/lib/queryClient'
import type { NewsItem } from '@/types'

// پیش‌واکشی باید «قصد» کاربر را دنبال کند، نه همهٔ کارت‌ها را: هاور/فوکوس یک
// بار، روی اشاره‌گر دقیق، و نه در حالت صرفه‌جویی داده یا دستگاه لمسی.

const { fetchNewsItemMock, fetchNewsCategoriesMock, preloadRouteMock } = vi.hoisted(() => ({
  fetchNewsItemMock: vi.fn(),
  fetchNewsCategoriesMock: vi.fn(),
  preloadRouteMock: vi.fn(() => Promise.resolve()),
}))

// چانک صفحهٔ جزئیات در تست دانلود نمی‌شود؛ فقط مسیر درخواستی بررسی می‌شود.
vi.mock('@/config/pages', () => ({ preloadRoute: preloadRouteMock }))

vi.mock('@/services/newsService', () => ({
  fetchNewsItem: fetchNewsItemMock,
  fetchNews: vi.fn(),
  fetchNewsCategories: fetchNewsCategoriesMock,
}))

const news: NewsItem = {
  id: 'n1',
  slug: 'demo-slug',
  title: 'خبر آزمایشی',
  excerpt: 'خلاصه',
  category: 'migration',
  publishedAt: '2026-02-01T00:00:00.000Z',
}

const otherNews: NewsItem = { ...news, id: 'n2', slug: 'other-slug', title: 'خبر دوم' }

function wrapperFor(client: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

function renderCard(client: QueryClient, { path = '/news', withBoundary = false } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        {withBoundary ? (
          <ErrorBoundary>
            <NewsCard item={news} />
          </ErrorBoundary>
        ) : (
          <NewsCard item={news} />
        )}
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

function renderList(client: QueryClient, items: NewsItem[]) {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <div>
          {items.map((item) => (
            <NewsCard key={item.id} item={item} />
          ))}
        </div>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

/** matchMedia با پاسخ صریح برای هر query؛ بقیه false. */
function setMedia(matches: Record<string, boolean>) {
  // `defineProperty` تا حتی بعد از تستی که matchMedia را undefined می‌کند
  // (و property را writable:false می‌گذاشت) هم قابل جایگزینی بماند.
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: matches[query] ?? false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

const DESKTOP = { '(pointer: fine)': true, '(pointer: coarse)': false, '(hover: none)': false }

function setSaveData(saveData?: boolean) {
  setConnection(saveData === undefined ? undefined : { saveData })
}

/** `navigator.connection` را با هر زیرمجموعه‌ای از Network Information API جایگزین می‌کند. */
function setConnection(connection?: { saveData?: boolean; effectiveType?: string }) {
  Object.defineProperty(navigator, 'connection', { configurable: true, value: connection })
}

afterEach(() => {
  fetchNewsItemMock.mockReset()
  fetchNewsCategoriesMock.mockReset()
  preloadRouteMock.mockClear()
  fetchNewsCategoriesMock.mockResolvedValue([])
  setSaveData(undefined)
  vi.restoreAllMocks()
})

describe('پیش‌واکشی صفحهٔ جزئیات با هاور/فوکوس', () => {
  it('با اشاره‌گر دقیق، همان کلید صفحهٔ جزئیات را یک بار پیش‌واکشی می‌کند', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    const { result } = renderHook(() => useNewsDetailPrefetch('demo-slug'), {
      wrapper: wrapperFor(client),
    })

    act(() => result.current.onHover())
    act(() => result.current.onHover())

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
    expect(fetchNewsItemMock).toHaveBeenCalledWith('demo-slug', { signal: expect.anything() })
    await waitFor(() => expect(client.getQueryData(newsKeys.item('demo-slug'))).toEqual(news))
  })

  it('با هاور/فوکوس، چانک کد صفحهٔ جزئیات هم یک بار درخواست می‌شود', () => {
    setMedia(DESKTOP)
    const client = createQueryClient()

    renderCard(client)
    expect(preloadRouteMock).not.toHaveBeenCalled()

    const card = screen.getByRole('article')
    const title = screen.getByRole('link', { name: news.title })
    fireEvent.pointerEnter(card)
    fireEvent.pointerEnter(card)
    fireEvent.focus(title)

    // همان مسیری که ROUTE_LOADERS به NewsDetailPage نسبت می‌دهد.
    expect(preloadRouteMock.mock.calls).toEqual([['/news/demo-slug']])
  })

  it('وقتی گاردها بلاک می‌کنند، چانک هم درخواست نمی‌شود', () => {
    setMedia({ '(pointer: fine)': false, '(pointer: coarse)': true, '(hover: none)': true })
    const client = createQueryClient()

    renderCard(client)
    fireEvent.pointerEnter(screen.getByRole('article'))
    expect(preloadRouteMock).not.toHaveBeenCalled()

    setMedia(DESKTOP)
    setSaveData(true)
    fireEvent.focus(screen.getByRole('link', { name: news.title }))
    expect(preloadRouteMock).not.toHaveBeenCalled()
  })

  it('هاور روی هر جای کارت دادهٔ جزئیات را با کلید همان صفحه در کش می‌گذارد', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    renderCard(client)
    expect(client.getQueryData(newsKeys.item('demo-slug'))).toBeUndefined()
    fireEvent.pointerEnter(screen.getByRole('article'))

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
    // همان کلید/داده‌ای که `useNewsItem` صفحهٔ جزئیات می‌خواند.
    expect(client.getQueryData(newsKeys.item('demo-slug'))).toEqual(news)
  })

  it('فوکوس کیبورد روی عنوان هم پیش‌واکشی می‌کند', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    renderCard(client)
    fireEvent.focus(screen.getByRole('link', { name: news.title }))

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
  })

  it('سوار شدن فهرست (بدون هاور/فوکوس) هیچ پیش‌واکشی‌ای نمی‌فرستد', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    renderList(client, [news, otherNews, { ...news, id: 'n3', slug: 'third-slug', title: 'خبر سوم' }])

    await act(async () => {})
    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('هاور دوباره و فوکوس بعد از هاور درخواست تازه نمی‌فرستد', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    renderCard(client)
    const card = screen.getByRole('article')
    const title = screen.getByRole('link', { name: news.title })

    fireEvent.pointerEnter(card)
    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
    fireEvent.pointerEnter(card)
    fireEvent.focus(title)
    fireEvent.pointerEnter(title)

    // یک چرخهٔ کامل ماکروتسک هم چیزی اضافه نکند.
    await act(async () => {})
    expect(fetchNewsItemMock).toHaveBeenCalledTimes(1)
  })

  it('بعد از گذشتن پنجرهٔ staleTime، هاور دوباره یک بار تازه می‌گیرد', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now)

    const { result } = renderHook(() => useNewsDetailPrefetch('demo-slug'), {
      wrapper: wrapperFor(client),
    })
    act(() => result.current.onHover())
    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))

    // داخل همان پنجره: بلاک.
    act(() => result.current.onHover())
    expect(fetchNewsItemMock).toHaveBeenCalledTimes(1)

    // بیرون پنجره: کش کهنه شده و تلاش تازه مجاز است.
    vi.spyOn(Date, 'now').mockReturnValue(now + 61_000)
    act(() => result.current.onHover())
    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(2))
  })

  it('هاور روی اشاره‌گر لمسی (pointer: coarse) هیچ درخواستی نمی‌فرستد', () => {
    setMedia({ '(pointer: fine)': false, '(pointer: coarse)': true, '(hover: none)': true })
    const client = createQueryClient()

    renderCard(client)
    const card = screen.getByRole('article')
    fireEvent.pointerEnter(card)
    fireEvent.pointerEnter(screen.getByRole('link', { name: news.title }))

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('روی دستگاهی که هاور ندارد (hover: none) هاور هیچ درخواستی نمی‌فرستد', () => {
    setMedia({ '(pointer: fine)': true, '(hover: none)': true })
    const client = createQueryClient()

    renderCard(client)
    fireEvent.pointerEnter(screen.getByRole('article'))

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('روی دستگاه بی‌هاور فوکوس هم پیش‌واکشی نمی‌کند (اشاره‌گر دقیق شرط است)', () => {
    // لمس/دستگاه بی‌هاور: نه هاور و نه فوکوس نباید ترافیک حدسی بسازد؛ صفحهٔ
    // جزئیات با خود کلیک/Enter داده‌اش را می‌گیرد.
    setMedia({ '(pointer: fine)': false, '(pointer: coarse)': true, '(hover: none)': true })
    const client = createQueryClient()

    renderCard(client)
    fireEvent.focus(screen.getByRole('link', { name: news.title }))

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('روی اتصال 2g یا slow-2g هاور و فوکوس درخواستی نمی‌فرستند', () => {
    setMedia(DESKTOP)
    const client = createQueryClient()
    const card = renderCard(client)
    const article = screen.getByRole('article')
    const title = screen.getByRole('link', { name: news.title })

    for (const effectiveType of ['slow-2g', '2g']) {
      setConnection({ effectiveType })
      fireEvent.pointerEnter(article)
      fireEvent.focus(title)
    }
    expect(fetchNewsItemMock).not.toHaveBeenCalled()
    card.unmount()
  })

  it('روی اتصال 3g/4g پیش‌واکشی انجام می‌شود', async () => {
    setMedia(DESKTOP)
    setConnection({ effectiveType: '4g' })
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    renderCard(client)
    fireEvent.pointerEnter(screen.getByRole('article'))

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
  })

  it('در حالت صرفه‌جویی داده فوکوس هم درخواست نمی‌فرستد', () => {
    setMedia(DESKTOP)
    setSaveData(true)
    const client = createQueryClient()

    renderCard(client)
    fireEvent.focus(screen.getByRole('link', { name: news.title }))

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('در حالت صرفه‌جویی داده حتی با ماوس درخواست نمی‌فرستد', () => {
    setMedia(DESKTOP)
    setSaveData(true)
    const client = createQueryClient()

    const { result } = renderHook(() => useNewsDetailPrefetch('demo-slug'), {
      wrapper: wrapperFor(client),
    })
    act(() => result.current.onHover())

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('وقتی سیستم reduced-data می‌خواهد یا پیش‌واکشی خاموش شده، درخواست نمی‌فرستد', () => {
    setMedia({ ...DESKTOP, '(prefers-reduced-data: reduce)': true })
    const client = createQueryClient()

    const { result: reduced } = renderHook(() => useNewsDetailPrefetch('demo-slug'), {
      wrapper: wrapperFor(client),
    })
    act(() => reduced.current.onHover())
    expect(fetchNewsItemMock).not.toHaveBeenCalled()

    setMedia(DESKTOP)
    const { result: disabled } = renderHook(
      () => useNewsDetailPrefetch('demo-slug', { enabled: false }),
      { wrapper: wrapperFor(client) },
    )
    act(() => disabled.current.onHover())
    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('کارتی که همان صفحهٔ جزئیات باز است پیش‌واکشی نمی‌کند (فارسی و سوئدی)', () => {
    setMedia(DESKTOP)
    const client = createQueryClient()

    renderCard(client, { path: '/news/demo-slug' })
    fireEvent.pointerEnter(screen.getByRole('article'))
    expect(fetchNewsItemMock).not.toHaveBeenCalled()

    renderCard(client, { path: '/news/demo-slug/sv' })
    const cards = screen.getAllByRole('article')
    fireEvent.pointerEnter(cards[cards.length - 1])
    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('دادهٔ کهنه در کش دوباره پیش‌واکشی می‌شود، دادهٔ تازه نه', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()
    // دادهٔ ۵ دقیقه‌ای با staleTime پیش‌فرض ۶۰ ثانیه کهنه است.
    client.setQueryData(newsKeys.item('demo-slug'), news, {
      updatedAt: Date.now() - 5 * 60 * 1000,
    })

    const { result } = renderHook(() => useNewsDetailPrefetch('demo-slug'), {
      wrapper: wrapperFor(client),
    })
    act(() => result.current.onHover())

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
  })

  it('دادهٔ تازه در کش را دوباره از شبکه نمی‌گیرد', () => {
    setMedia(DESKTOP)
    const client = createQueryClient()
    client.setQueryData(newsKeys.item('demo-slug'), news)

    const { result } = renderHook(() => useNewsDetailPrefetch('demo-slug'), {
      wrapper: wrapperFor(client),
    })
    act(() => result.current.onHover())

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })

  it('خطای پیش‌واکشی بی‌صدا و بدون retry می‌ماند و به error boundary نمی‌رسد', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockRejectedValue(new Error('boom'))
    // کلاینت واقعی پروژه: retry پیش‌فرض روشن است؛ پیش‌واکشی باید خودش
    // retry را خاموش کند تا یک شکست، چند درخواست نسازد.
    const client = createQueryClient()

    renderCard(client, { withBoundary: true })
    fireEvent.pointerEnter(screen.getByRole('article'))

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
    // بیشتر از تأخیر تلاش دوباره (۲۵۰–۵۰۰ms) صبر می‌کنیم.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700))
    })

    expect(fetchNewsItemMock).toHaveBeenCalledTimes(1)
    // کارت سالم است و خطا فقط داخل کش مانده (نه استثنا، نه پیام کاربر).
    expect(screen.getByRole('link', { name: news.title })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText('مشکلی پیش آمد')).not.toBeInTheDocument()
    expect(client.getQueryState(newsKeys.item('demo-slug'))?.status).toBe('error')
  })

  it('بدون matchMedia (محیط تست/SSR) کرش نمی‌کند و امن رفتار می‌کند', async () => {
    // jsdom این API را ندارد؛ برخی مرورگرهای قدیمی هم ندارند.
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: undefined,
    })
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    const { result } = renderHook(() => useNewsDetailPrefetch('demo-slug'), {
      wrapper: wrapperFor(client),
    })

    try {
      expect(() => act(() => result.current.onHover())).not.toThrow()
      await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
      expect(client.getQueryData(newsKeys.item('demo-slug'))).toEqual(news)
    } finally {
      // بقیهٔ تست‌های فایل به matchMedia نیاز دارند.
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      })
    }
  })
})

describe('پیش‌واکشی با فشردن کارت (لمس)', () => {
  const COARSE = { '(pointer: fine)': false, '(pointer: coarse)': true, '(hover: none)': true }

  it('روی دستگاه لمسی، pointerdown یک بار داده و چانک را گرم می‌کند و touchstart دوباره نه', async () => {
    setMedia(COARSE)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    renderCard(client)
    const card = screen.getByRole('article')
    // هاور روی این دستگاه اصلاً وجود ندارد.
    fireEvent.pointerEnter(card)
    expect(fetchNewsItemMock).not.toHaveBeenCalled()

    fireEvent.pointerDown(card)
    fireEvent.touchStart(card)
    fireEvent.pointerDown(card)

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
    expect(fetchNewsItemMock).toHaveBeenCalledWith('demo-slug', { signal: expect.anything() })
    expect(client.getQueryData(newsKeys.item('demo-slug'))).toEqual(news)
    expect(preloadRouteMock.mock.calls).toEqual([['/news/demo-slug']])
  })

  it('فشردن روی دستگاه لمسی با saveData/2g/reduced-data هیچ درخواستی نمی‌فرستد', () => {
    setMedia(COARSE)
    const client = createQueryClient()
    const card = renderCard(client)
    const article = screen.getByRole('article')

    setSaveData(true)
    fireEvent.pointerDown(article)
    fireEvent.touchStart(article)

    setSaveData(undefined)
    setConnection({ effectiveType: '2g' })
    fireEvent.pointerDown(article)

    setConnection(undefined)
    setMedia({ ...COARSE, '(prefers-reduced-data: reduce)': true })
    fireEvent.pointerDown(article)

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
    expect(preloadRouteMock).not.toHaveBeenCalled()
    card.unmount()
  })

  it('روی اشاره‌گر دقیق هم فشردن (پیش از کلیک) همان داده را گرم می‌کند', async () => {
    setMedia(DESKTOP)
    fetchNewsItemMock.mockResolvedValue(news)
    const client = createQueryClient()

    renderCard(client)
    fireEvent.pointerDown(screen.getByRole('article'))

    await waitFor(() => expect(fetchNewsItemMock).toHaveBeenCalledTimes(1))
  })

  it('فشردن کارتی که همان صفحهٔ جزئیات باز است درخواستی نمی‌فرستد', () => {
    setMedia(COARSE)
    const client = createQueryClient()

    renderCard(client, { path: '/news/demo-slug' })
    fireEvent.pointerDown(screen.getByRole('article'))

    expect(fetchNewsItemMock).not.toHaveBeenCalled()
  })
})
