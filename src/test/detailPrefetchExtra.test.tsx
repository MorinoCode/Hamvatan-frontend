import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { preloadRouteMock, fetchItemMock } = vi.hoisted(() => ({
  preloadRouteMock: vi.fn(),
  fetchItemMock: vi.fn(),
}))

vi.mock('@/config/pages', () => ({ preloadRoute: preloadRouteMock }))

import { useDetailPrefetch } from '@/hooks/useDetailPrefetch'

function media() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(pointer: fine)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  media()
  preloadRouteMock.mockResolvedValue(undefined)
  fetchItemMock.mockResolvedValue({ ok: true })
})

afterEach(() => {
  vi.restoreAllMocks()
})

function renderPrefetch(options: Partial<Parameters<typeof useDetailPrefetch>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(
    () =>
      useDetailPrefetch({
        queryKey: ['item', 'x'],
        queryFn: fetchItemMock,
        paths: ['/news/x'],
        ...options,
      }),
    {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    },
  )
  return result
}

describe('useDetailPrefetch extras', () => {
  it('بدون مسیر کاری نمی‌کند', () => {
    const result = renderPrefetch({ paths: [] })
    act(() => result.current.onHover())
    expect(preloadRouteMock).not.toHaveBeenCalled()
    expect(fetchItemMock).not.toHaveBeenCalled()
  })

  it('خطای preloadRoute بلعیده می‌شود و داده پیش‌واکشی می‌شود', async () => {
    preloadRouteMock.mockRejectedValue(new Error('chunk failed'))
    const result = renderPrefetch()
    act(() => result.current.onHover())
    await waitFor(() => expect(fetchItemMock).toHaveBeenCalledTimes(1))
  })

  it('خطای خود prefetch هم بلعیده می‌شود', async () => {
    fetchItemMock.mockRejectedValue(new Error('network'))
    const result = renderPrefetch()
    act(() => result.current.onHover())
    await waitFor(() => expect(fetchItemMock).toHaveBeenCalledTimes(1))
  })

  it('هاور دوباره در همان پنجره درخواست تازه نمی‌فرستد', async () => {
    const result = renderPrefetch()
    act(() => result.current.onHover())
    await waitFor(() => expect(fetchItemMock).toHaveBeenCalledTimes(1))
    act(() => result.current.onHover())
    expect(fetchItemMock).toHaveBeenCalledTimes(1)
  })

  it('مسیر باز فعلی و enabled=false پیش‌واکشی نمی‌کنند', () => {
    const onCurrent = renderPrefetch({ currentPathname: '/news/x' })
    act(() => onCurrent.current.onHover())
    expect(fetchItemMock).not.toHaveBeenCalled()

    const disabled = renderPrefetch({ enabled: false })
    act(() => disabled.current.onPress())
    expect(fetchItemMock).not.toHaveBeenCalled()
  })
})
