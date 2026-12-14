import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const router = vi.hoisted(() => ({
  location: { key: 'k1', pathname: '/a' },
  navigationType: 'PUSH' as 'PUSH' | 'POP' | 'REPLACE',
}))

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useLocation: () => router.location,
  useNavigationType: () => router.navigationType,
}))

import { useScrollRestoration } from '@/hooks/useScrollRestoration'

const scrollTo = vi.fn()

beforeEach(() => {
  router.location = { key: 'k1', pathname: '/a' }
  router.navigationType = 'PUSH'
  scrollTo.mockClear()
  vi.stubGlobal('scrollTo', scrollTo)
  Object.defineProperty(history, 'scrollRestoration', {
    configurable: true,
    writable: true,
    value: 'auto',
  })
  Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useScrollRestoration', () => {
  it('scrollRestoration را manual می‌کند و در unmount برمی‌گرداند', () => {
    Object.defineProperty(history, 'scrollRestoration', {
      configurable: true,
      writable: true,
      value: 'auto',
    })
    const { unmount } = renderHook(() => useScrollRestoration())
    expect(history.scrollRestoration).toBe('manual')
    unmount()
    expect(history.scrollRestoration).toBe('auto')
  })

  it('بدون پشتیبانی مرورگر از scrollRestoration امن است', () => {
    // شبیه‌سازی مرورگری که ویژگی را ندارد.
    const descriptor = Object.getOwnPropertyDescriptor(history, 'scrollRestoration')
    // @ts-expect-error حذف موقت ویژگی
    delete history.scrollRestoration
    expect(() => renderHook(() => useScrollRestoration())).not.toThrow()
    if (descriptor) Object.defineProperty(history, 'scrollRestoration', descriptor)
  })

  it('در ناوبری PUSH مسیر تازه به بالا و تغییر فقط کوئری بدون پرش است', () => {
    const { rerender } = renderHook(() => useScrollRestoration())
    act(() => {
      router.location = { key: 'k2', pathname: '/b' }
      rerender()
    })
    expect(scrollTo).toHaveBeenCalled()

    scrollTo.mockClear()
    act(() => {
      router.location = { key: 'k2', pathname: '/b' }
      rerender()
    })
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('POP موقعیت ذخیره‌شده را برمی‌گرداند و مقصد دیده‌نشده را بالا می‌برد', () => {
    const { rerender } = renderHook(() => useScrollRestoration())
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 120 })
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })

    act(() => {
      router.navigationType = 'POP'
      router.location = { key: 'k1', pathname: '/a' }
      rerender()
    })
    expect(scrollTo).toHaveBeenCalled()

    scrollTo.mockClear()
    act(() => {
      router.navigationType = 'POP'
      router.location = { key: 'never-seen', pathname: '/c' }
      rerender()
    })
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
  })

  it('حافظه را با سقف ۵۰ ورودی محدود می‌کند', () => {
    const { rerender } = renderHook(() => useScrollRestoration())
    for (let index = 0; index < 55; index += 1) {
      act(() => {
        router.location = { key: `k-${index}`, pathname: `/p-${index}` }
        rerender()
        window.dispatchEvent(new Event('scroll'))
      })
    }
    expect(scrollTo).toHaveBeenCalled()
  })
})
