import { act, render, renderHook } from '@testing-library/react'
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

const track = vi.hoisted(() => vi.fn())
vi.mock('@/services/adsService', () => ({ trackAdImpression: track }))

import { useScrollRestoration } from '@/hooks/useScrollRestoration'
import { useAdImpression } from '@/hooks/useAdImpression'

describe('useScrollRestoration (throttle and resize)', () => {
  const scrollTo = vi.fn()
  let resizeCallbacks: Array<() => void> = []

  class FakeResizeObserver {
    constructor(cb: () => void) {
      resizeCallbacks.push(cb)
    }
    observe = vi.fn()
    disconnect = vi.fn()
  }

  function setScroll(y: number) {
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: y })
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(10_000)
    router.location = { key: 'k1', pathname: '/a' }
    router.navigationType = 'PUSH'
    resizeCallbacks = []
    scrollTo.mockClear()
    vi.stubGlobal('scrollTo', scrollTo)
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 5000,
    })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
    setScroll(0)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  function goBackTo(rerender: () => void, key: string, pathname: string) {
    act(() => {
      router.navigationType = 'POP'
      router.location = { key, pathname }
      rerender()
    })
  }

  it('a scroll burst within 16ms is coalesced and the trailing position is saved', () => {
    const { rerender } = renderHook(() => useScrollRestoration())
    setScroll(100)
    act(() => {
      window.dispatchEvent(new Event('scroll')) // leading call records 100
    })
    setScroll(300)
    act(() => {
      window.dispatchEvent(new Event('scroll')) // schedules trailing timer
      window.dispatchEvent(new Event('scroll')) // timer already pending: ignored
    })
    act(() => {
      vi.advanceTimersByTime(20) // trailing call records 300
    })
    // navigate away and back: the last recorded position must be restored
    act(() => {
      router.navigationType = 'PUSH'
      router.location = { key: 'k2', pathname: '/b' }
      rerender()
    })
    scrollTo.mockClear()
    goBackTo(rerender, 'k1', '/a')
    expect(scrollTo).toHaveBeenCalledWith({ top: 300, behavior: 'instant' })
  })

  it('re-clamps to the saved position when the document height changes', () => {
    renderHook(() => useScrollRestoration())
    setScroll(400)
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })
    scrollTo.mockClear()
    expect(resizeCallbacks.length).toBeGreaterThan(0)
    act(() => resizeCallbacks.at(-1)!())
    expect(scrollTo).toHaveBeenCalledWith({ top: 400, behavior: 'instant' })
  })

  it('resize does nothing when no position has been recorded for this entry', () => {
    renderHook(() => useScrollRestoration())
    scrollTo.mockClear()
    act(() => resizeCallbacks.at(-1)!())
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('evicts the oldest remembered entries beyond 50', () => {
    const { rerender } = renderHook(() => useScrollRestoration())
    for (let i = 0; i < 52; i++) {
      setScroll(i + 1)
      act(() => {
        vi.advanceTimersByTime(50)
        window.dispatchEvent(new Event('scroll'))
      })
      act(() => {
        router.navigationType = 'PUSH'
        router.location = { key: `n${i}`, pathname: `/p${i}` }
        rerender()
      })
    }
    // entry k1 (first, recorded as 1) was evicted: POP to it on a different path goes to top
    scrollTo.mockClear()
    goBackTo(rerender, 'k1', '/a')
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
    // n50 was recorded during the 52nd step (scrollY=52) and survives
    scrollTo.mockClear()
    goBackTo(rerender, 'n50', '/p50')
    expect(scrollTo).toHaveBeenCalledWith({ top: 52, behavior: 'instant' })
  })
})

describe('useAdImpression', () => {
  const original = globalThis.IntersectionObserver
  afterEach(() => {
    globalThis.IntersectionObserver = original
    vi.unstubAllGlobals()
    track.mockClear()
  })

  function Probe({ id, placement }: { id: string; placement?: 'news-top' }) {
    const ref = useAdImpression(id, placement as never)
    return <div ref={ref} data-testid="ad" />
  }

  function stubRect(rect: Partial<DOMRect>) {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
      ...rect,
    } as DOMRect)
  }

  describe('with IntersectionObserver', () => {
    let callback: IntersectionObserverCallback
    const disconnect = vi.fn()
    beforeEach(() => {
      disconnect.mockClear()
      class IO {
        constructor(cb: IntersectionObserverCallback) {
          callback = cb
        }
        observe = vi.fn()
        disconnect = disconnect
      }
      globalThis.IntersectionObserver = IO as never
    })

    const entry = (over: Record<string, unknown>) =>
      ({
        isIntersecting: true,
        boundingClientRect: { width: 100, height: 100 },
        intersectionRect: { width: 100, height: 100 },
        rootBounds: { height: 800 },
        ...over,
      }) as unknown as IntersectionObserverEntry

    it('passes the placement to the tracker and disconnects after firing', () => {
      render(<Probe id="7" placement="news-top" />)
      act(() => callback([entry({})], {} as never))
      expect(track).toHaveBeenCalledExactlyOnceWith('7', 'news-top')
      expect(disconnect).toHaveBeenCalled()
    })

    it('omits the placement argument when none was given', () => {
      render(<Probe id="7" />)
      act(() => callback([entry({})], {} as never))
      expect(track).toHaveBeenCalledExactlyOnceWith('7')
    })

    it('ignores entries that are not intersecting', () => {
      render(<Probe id="7" />)
      act(() => callback([entry({ isIntersecting: false })], {} as never))
      expect(track).not.toHaveBeenCalled()
    })

    it('falls back to window.innerHeight when rootBounds is missing', () => {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 400 })
      render(<Probe id="7" />)
      // 10% of area visible, but 300px >= 50% of the 400px viewport
      act(() =>
        callback(
          [
            entry({
              rootBounds: null,
              boundingClientRect: { width: 100, height: 3000 },
              intersectionRect: { width: 100, height: 300 },
            }),
          ],
          {} as never,
        ),
      )
      expect(track).toHaveBeenCalledTimes(1)
    })

    it('does not count an entry with under 50% area and under 50% viewport height', () => {
      render(<Probe id="7" />)
      act(() =>
        callback(
          [entry({ intersectionRect: { width: 100, height: 20 } })],
          {} as never,
        ),
      )
      expect(track).not.toHaveBeenCalled()
    })

    it('fires only once even if the callback runs again', () => {
      render(<Probe id="7" />)
      act(() => callback([entry({})], {} as never))
      act(() => callback([entry({})], {} as never))
      expect(track).toHaveBeenCalledTimes(1)
    })
  })

  describe('without IntersectionObserver', () => {
    beforeEach(() => {
      vi.stubGlobal('IntersectionObserver', undefined)
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 })
    })
    afterEach(() => vi.restoreAllMocks())

    it('fires immediately when the element is on screen, and stops listening', () => {
      stubRect({ left: 0, right: 100, top: 100, bottom: 200, width: 100, height: 100 })
      const remove = vi.spyOn(window, 'removeEventListener')
      render(<Probe id="9" placement="news-top" />)
      expect(track).toHaveBeenCalledExactlyOnceWith('9', 'news-top')
      expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function))
      expect(remove).toHaveBeenCalledWith('resize', expect.any(Function))
    })

    it('waits for a scroll that brings the element into view', () => {
      stubRect({ left: 0, right: 100, top: 2000, bottom: 2100, width: 100, height: 100 })
      render(<Probe id="9" />)
      expect(track).not.toHaveBeenCalled()
      stubRect({ left: 0, right: 100, top: 100, bottom: 200, width: 100, height: 100 })
      act(() => {
        window.dispatchEvent(new Event('scroll'))
      })
      expect(track).toHaveBeenCalledExactlyOnceWith('9')
    })

    it('uses documentElement client sizes when window sizes are zero', () => {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 0 })
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 0 })
      Object.defineProperty(document.documentElement, 'clientHeight', {
        configurable: true,
        value: 800,
      })
      Object.defineProperty(document.documentElement, 'clientWidth', {
        configurable: true,
        value: 1000,
      })
      stubRect({ left: 0, right: 100, top: 0, bottom: 100, width: 100, height: 100 })
      render(<Probe id="9" />)
      expect(track).toHaveBeenCalledTimes(1)
    })

    it('never fires for a zero-area element', () => {
      stubRect({})
      render(<Probe id="9" />)
      expect(track).not.toHaveBeenCalled()
    })
  })

  it('does nothing without an ad id', () => {
    globalThis.IntersectionObserver = vi.fn() as never
    render(<Probe id="" />)
    expect(globalThis.IntersectionObserver).not.toHaveBeenCalled()
  })
})
