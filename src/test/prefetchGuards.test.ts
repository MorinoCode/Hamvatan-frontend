import { afterEach, describe, expect, it, vi } from 'vitest'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import {
  canPrefetch,
  canPrefetchOnHover,
  canPrefetchOnPress,
  pathnameMatches,
  shouldPrefetch,
  staleTimeOf,
} from '@/lib/prefetchGuards'

const originalConnection = Object.getOwnPropertyDescriptor(navigator, 'connection')

function setConnection(connection: { saveData?: boolean; effectiveType?: string } | undefined) {
  Object.defineProperty(navigator, 'connection', { configurable: true, value: connection })
}

type MatchMediaValue = boolean | ((query: string) => boolean) | undefined

function setMatchMedia(value: MatchMediaValue) {
  if (value === undefined) {
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: undefined })
    return
  }
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: typeof value === 'function' ? value(query) : value,
      media: query,
    })),
  })
}

afterEach(() => {
  if (originalConnection) Object.defineProperty(navigator, 'connection', originalConnection)
  else Reflect.deleteProperty(navigator, 'connection')
  setMatchMedia(undefined)
})

describe('canPrefetch', () => {
  it('وقتی navigator یا matchMedia نیست، پیش‌واکشی مجاز است', () => {
    expect(canPrefetch()).toBe(true)
  })

  it('حالت صرفه‌جویی داده و اتصال کند را رد می‌کند', () => {
    setConnection({ saveData: true })
    expect(canPrefetch()).toBe(false)
    setConnection({ effectiveType: 'slow-2g' })
    expect(canPrefetch()).toBe(false)
    setConnection({ effectiveType: '2g' })
    expect(canPrefetch()).toBe(false)
    setConnection({ effectiveType: '4g' })
    expect(canPrefetch()).toBe(true)
  })

  it('prefers-reduced-data را رعایت می‌کند', () => {
    setMatchMedia(true)
    expect(canPrefetch()).toBe(false)
    setMatchMedia(false)
    expect(canPrefetch()).toBe(true)
  })
})

describe('canPrefetchOnHover', () => {
  it('روی دستگاه اشاره‌گر درشت یا بی‌هاور مجاز نیست', () => {
    setMatchMedia((query) => query === '(pointer: coarse)')
    expect(canPrefetchOnHover()).toBe(false)
    setMatchMedia((query) => query === '(hover: none)')
    expect(canPrefetchOnHover()).toBe(false)
    // فقط pointer:fine است که هاور را مجاز می‌کند.
    setMatchMedia((query) => query === '(pointer: fine)')
    expect(canPrefetchOnHover()).toBe(true)
    setMatchMedia(false)
    expect(canPrefetchOnHover()).toBe(false)
  })

  it('بدون matchMedia پیش‌فرض دسکتاپ است', () => {
    setMatchMedia(undefined)
    expect(canPrefetchOnHover()).toBe(true)
  })

  it('وقتی پیش‌واکشی کلی مجاز نیست، هاور هم مجاز نیست', () => {
    setConnection({ saveData: true })
    setMatchMedia(true)
    expect(canPrefetchOnHover()).toBe(false)
  })
})

describe('canPrefetchOnPress', () => {
  it('فقط همان گاردهای هزینه را اعمال می‌کند', () => {
    setConnection({ effectiveType: '3g' })
    expect(canPrefetchOnPress()).toBe(true)
    setConnection({ effectiveType: '2g' })
    expect(canPrefetchOnPress()).toBe(false)
  })
})

function client(options: { staleTime?: number | ((q: unknown) => number) } = {}, state?: unknown): QueryClient {
  return {
    getDefaultOptions: () => ({ queries: { staleTime: options.staleTime } }),
    getQueryState: vi.fn(() => state),
  } as unknown as QueryClient
}

describe('staleTimeOf', () => {
  it('مقدار عددی را می‌خواند و برای تنظیمات تابعی به پیش‌فرض برمی‌گردد', () => {
    expect(staleTimeOf(client({ staleTime: 5000 }))).toBe(5000)
    expect(staleTimeOf(client())).toBe(60_000)
    expect(staleTimeOf(client({ staleTime: () => 1 }))).toBe(60_000)
  })
})

describe('shouldPrefetch', () => {
  const key: QueryKey = ['news', '1']

  it('برای کوئری بدون state درخواست می‌فرستد', () => {
    expect(shouldPrefetch(client(), key)).toBe(true)
  })

  it('در حال واکشی را رد می‌کند', () => {
    expect(shouldPrefetch(client({}, { fetchStatus: 'fetching', status: 'pending' }), key)).toBe(false)
  })

  it('کوئری ناموفق یا نامعتبر یا کهنه را می‌پذیرد', () => {
    expect(shouldPrefetch(client({}, { fetchStatus: 'idle', status: 'error' }), key)).toBe(true)
    expect(
      shouldPrefetch(client({}, { fetchStatus: 'idle', status: 'success', dataUpdatedAt: Date.now() }), key),
    ).toBe(false)
    expect(
      shouldPrefetch(client({}, { fetchStatus: 'idle', status: 'success', dataUpdatedAt: 0 }), key),
    ).toBe(true)
    expect(
      shouldPrefetch(
        client({}, { fetchStatus: 'idle', status: 'success', dataUpdatedAt: Date.now(), isInvalidated: true }),
        key,
      ),
    ).toBe(true)
  })

  it('دادهٔ تازه‌تر از staleTime را رد می‌کند', () => {
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now)
    expect(
      shouldPrefetch(
        client({ staleTime: 5000 }, { fetchStatus: 'idle', status: 'success', dataUpdatedAt: now - 1000 }),
        key,
      ),
    ).toBe(false)
    vi.restoreAllMocks()
  })
})

describe('pathnameMatches', () => {
  it('مسیر خالی یا نامطابق را رد می‌کند', () => {
    expect(pathnameMatches(undefined, '/news')).toBe(false)
    expect(pathnameMatches('/jobs', '/news')).toBe(false)
  })

  it('اسلش پایانی و اسلاگ کدگذاری‌شده را نادیده می‌گیرد', () => {
    expect(pathnameMatches('/news/42/', '/news/42')).toBe(true)
    expect(pathnameMatches('/news/%D8%A2', '/news/آ')).toBe(true)
  })

  it('برای اسلاگ بدفرم به مقایسهٔ ساده برمی‌گردد', () => {
    expect(pathnameMatches('/news/%E0%A4%A', '/news/%E0%A4%A')).toBe(true)
    expect(pathnameMatches('/news/%E0%A4%A', '/news/other')).toBe(false)
  })
})
