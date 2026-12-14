import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { trackMock } = vi.hoisted(() => ({ trackMock: vi.fn() }))
vi.mock('@/services/adsService', () => ({ trackAdImpression: trackMock }))

import { useAdImpression } from '@/hooks/useAdImpression'

class FakeObserver {
  static instances: FakeObserver[] = []
  disconnect = vi.fn()
  observe = vi.fn()
  constructor(public callback: IntersectionObserverCallback) {
    FakeObserver.instances.push(this)
  }
}

function Probe({ adId }: { adId: string }) {
  const ref = useAdImpression(adId)
  return <div ref={ref} data-testid="ad" />
}

function entry(target: Element, ratio: number, rect: { w: number; h: number }, visibleH: number, viewH = 800) {
  return {
    target,
    isIntersecting: ratio > 0 || visibleH > 0,
    intersectionRatio: ratio,
    boundingClientRect: { width: rect.w, height: rect.h },
    intersectionRect: { width: rect.w, height: visibleH },
    rootBounds: { width: 1000, height: viewH },
  } as unknown as IntersectionObserverEntry
}

const original = globalThis.IntersectionObserver
beforeEach(() => {
  globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver
})
afterEach(() => {
  globalThis.IntersectionObserver = original
  FakeObserver.instances = []
  vi.clearAllMocks()
})

describe('useAdImpression با رندر واقعی (ref قبل از effect وصل می‌شود)', () => {
  it('در mount اول observer می‌سازد و با ۵۰٪ مساحت ثبت می‌کند', () => {
    const { getByTestId } = render(<Probe adId="1" />)
    const observer = FakeObserver.instances.at(-1)!
    expect(observer).toBeDefined()
    const el = getByTestId('ad')
    act(() => observer.callback([entry(el, 0.6, { w: 300, h: 100 }, 60)], observer as never))
    expect(trackMock).toHaveBeenCalledTimes(1)
  })

  it('بنر بلند: ۵۰٪ ارتفاع viewport کافی است حتی اگر نسبت مساحت کمتر باشد', () => {
    const { getByTestId } = render(<Probe adId="1" />)
    const observer = FakeObserver.instances.at(-1)!
    // بنر ۳۰۰۰px، ۴۰۰px (۵۰٪ از viewport=800) دیده می‌شود → نسبت ۰.۱۳
    act(() => observer.callback([entry(getByTestId('ad'), 0.13, { w: 1000, h: 3000 }, 400)], observer as never))
    expect(trackMock).toHaveBeenCalledTimes(1)
  })

  it('عنصر با مساحت صفر ثبت نمی‌شود', () => {
    const { getByTestId } = render(<Probe adId="1" />)
    const observer = FakeObserver.instances.at(-1)!
    act(() => observer.callback([entry(getByTestId('ad'), 1, { w: 0, h: 0 }, 0)], observer as never))
    expect(trackMock).not.toHaveBeenCalled()
  })

  it('با تغییر adId دوباره مشاهده و ثبت می‌شود', () => {
    const { getByTestId, rerender } = render(<Probe adId="1" />)
    const first = FakeObserver.instances.at(-1)!
    act(() => first.callback([entry(getByTestId('ad'), 1, { w: 300, h: 100 }, 100)], first as never))
    expect(trackMock).toHaveBeenLastCalledWith('1')

    rerender(<Probe adId="2" />)
    const second = FakeObserver.instances.at(-1)!
    expect(second).not.toBe(first)
    act(() => second.callback([entry(getByTestId('ad'), 1, { w: 300, h: 100 }, 100)], second as never))
    expect(trackMock).toHaveBeenLastCalledWith('2')
    expect(trackMock).toHaveBeenCalledTimes(2)
  })
})
