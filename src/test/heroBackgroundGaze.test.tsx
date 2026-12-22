import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HeroBackground from '@/components/HomeHero/HeroBackground'
import gazeFrames from '@/components/HomeHero/gaze-frames.json'

type Listener = () => void
interface FakeQuery {
  matches: boolean
  addEventListener: (type: string, cb: Listener) => void
  removeEventListener: (type: string, cb: Listener) => void
  listeners: Set<Listener>
}

const makeQuery = (matches: boolean): FakeQuery => {
  const listeners = new Set<Listener>()
  return {
    matches,
    listeners,
    addEventListener: (_type, cb) => listeners.add(cb),
    removeEventListener: (_type, cb) => listeners.delete(cb),
  }
}

// چشم‌ها در مرکز فریم ۱۹۲۰×۱۰۸۰ (مقیاس ۱) روی (۹۴۸، ۴۱۸) می‌افتد.
const EYE = { x: 948, y: 418 }
const sample = gazeFrames[0] as [number, number]
const sampleTime = sample[1] + 1 / 240

let mobile: FakeQuery
let reduced: FakeQuery
let rafQueue: Array<() => void>

function setup({ isMobile = false, isReduced = false }: { isMobile?: boolean; isReduced?: boolean } = {}) {
  mobile = makeQuery(isMobile)
  reduced = makeQuery(isReduced)
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => (q.includes('max-width') ? mobile : reduced)),
  )
  const view = render(<HeroBackground />)
  // فریم اولیهٔ ready() را می‌گذرانیم تا تست‌ها فقط زمان‌بندی‌های خودشان را ببینند.
  flushFrames()
  return { view, video: view.container.querySelector('video') as HTMLVideoElement }
}

/** ویدئو باید پیش از mount مقادیرش تنظیم شود؛ پس روی prototype تعریف می‌کنیم. */
function stubVideo(props: { readyState?: number; seeking?: boolean; duration?: number; rect?: Record<string, number> } = {}) {
  const state = { currentTime: 0, sets: [] as number[] }
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { configurable: true, get: () => props.readyState ?? 4 })
  Object.defineProperty(HTMLMediaElement.prototype, 'seeking', { configurable: true, get: () => props.seeking ?? false })
  Object.defineProperty(HTMLMediaElement.prototype, 'duration', { configurable: true, get: () => props.duration ?? Number.NaN })
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    configurable: true,
    get: () => state.currentTime,
    set: (value: number) => {
      state.currentTime = value
      state.sets.push(value)
    },
  })
  const rect = props.rect ?? { left: 0, top: 0, width: 1920, height: 1080 }
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect as unknown as DOMRect)
  return state
}

const flushFrames = () => {
  const queue = rafQueue
  rafQueue = []
  act(() => queue.forEach((cb) => cb()))
}

/** نشانگر را با زاویهٔ مشخص (رادیان) و فاصلهٔ ۱۰۰۰ از چشم می‌گذارد. */
const pointAt = (angle: number) =>
  act(() => {
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: EYE.x + Math.cos(angle) * 1000,
        clientY: EYE.y + Math.sin(angle) * 1000,
      }),
    )
  })

beforeEach(() => {
  rafQueue = []
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => rafQueue.push(cb))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  for (const key of ['readyState', 'seeking', 'duration', 'currentTime']) {
    delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>)[key]
  }
})

describe('HeroBackground', () => {
  it('ویدئوی بی‌صدا و پنهان از صفحه‌خوان با منبع پوستر اسکراب را رندر می‌کند', () => {
    stubVideo()
    const { view } = setup()
    const wrapper = view.container.firstElementChild!
    expect(wrapper).toHaveAttribute('aria-hidden', 'true')
    const video = wrapper.querySelector('video')!
    expect(video.muted).toBe(true)
    expect(video).toHaveAttribute('src', '/hero-scrub.mp4')
    expect(video).toHaveAttribute('playsinline')
  })

  it('در دسکتاپ ویدئو متوقف و بدون loop می‌شود و حرکت ماوس فریم متناظر جهت نگاه را انتخاب می‌کند', () => {
    const state = stubVideo()
    const { video } = setup()
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
    expect(video.loop).toBe(false)
    pointAt(sample[0])
    flushFrames()
    expect(state.sets).toEqual([sampleTime])
  })

  it('زمان هدف را به پایان ویدئو (منهای یک فریم) محدود می‌کند', () => {
    const state = stubVideo({ duration: 2.5 })
    setup()
    pointAt(sample[0])
    flushFrames()
    expect(state.sets[0]).toBeCloseTo(2.5 - 1 / 24, 6)
  })

  it('مقیاس cover را برای قاب غیر ۱۶:۹ رعایت می‌کند', () => {
    const state = stubVideo({ rect: { left: 100, top: 50, width: 960, height: 1080 } })
    setup()
    // scale = max(960/1920, 1080/1080) = 1 ⇒ چشم در (100+480-12، 50+540-122)
    const eye = { x: 100 + 480 - 12, y: 50 + 540 - 122 }
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: eye.x + Math.cos(sample[0]) * 500,
          clientY: eye.y + Math.sin(sample[0]) * 500,
        }),
      )
    })
    flushFrames()
    expect(state.sets).toEqual([sampleTime])
  })

  it('نشانگر نزدیک (≤۸px) به چشم هدف را عوض نمی‌کند', () => {
    const state = stubVideo()
    setup()
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: EYE.x + 5, clientY: EYE.y + 5 }))
    })
    flushFrames()
    expect(rafQueue).toHaveLength(0)
    expect(state.sets).toEqual([])
  })

  it('اگر قاب ویدئو اندازه ندارد هدف را به‌روز نمی‌کند', () => {
    const state = stubVideo({ rect: { left: 0, top: 0, width: 0, height: 0 } })
    setup()
    pointAt(sample[0])
    flushFrames()
    expect(state.sets).toEqual([])
  })

  it('چند حرکت پیاپی فقط یک فریم انیمیشن زمان‌بندی می‌کند و آخرین هدف اعمال می‌شود', () => {
    const state = stubVideo()
    setup()
    const second = gazeFrames[10] as [number, number]
    pointAt(sample[0])
    pointAt(second[0])
    expect(rafQueue).toHaveLength(1)
    flushFrames()
    expect(state.sets).toEqual([second[1] + 1 / 240])
  })

  it('اگر requestAnimationFrame همگام اجرا شود، seek همان لحظه انجام می‌شود و بعدی دوباره زمان‌بندی می‌شود', () => {
    const state = stubVideo()
    setup()
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
      cb()
      return 7
    })
    const second = gazeFrames[10] as [number, number]
    pointAt(sample[0])
    expect(state.sets).toEqual([sampleTime])
    pointAt(second[0])
    expect(state.sets).toEqual([sampleTime, second[1] + 1 / 240])
  })

  it('زمانی که ویدئو از پیش نزدیک به هدف است دوباره seek نمی‌کند', () => {
    const state = stubVideo()
    setup()
    state.currentTime = sampleTime + 1 / 100
    pointAt(sample[0])
    flushFrames()
    expect(state.sets).toEqual([])
  })

  it('تا آماده‌شدن داده (readyState<2) یا حین seek قبلی، seek نمی‌کند', () => {
    const props = { readyState: 1, seeking: false }
    const state = stubVideo(props)
    const { video } = setup()
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled()
    pointAt(sample[0])
    flushFrames()
    expect(state.sets).toEqual([])
    // با رسیدن loadeddata آماده می‌شود، ولی هنوز در حال seek است
    props.readyState = 4
    props.seeking = true
    act(() => {
      video.dispatchEvent(new Event('loadeddata'))
    })
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
    flushFrames()
    expect(state.sets).toEqual([])
    // seeked بعدی دوباره زمان‌بندی می‌کند و حالا اعمال می‌شود
    props.seeking = false
    act(() => {
      video.dispatchEvent(new Event('seeked'))
    })
    flushFrames()
    expect(state.sets).toEqual([sampleTime])
  })

  it('اسکرول و resize هدف را با آخرین جای نشانگر دوباره می‌سنجند', () => {
    const rect = { left: 0, top: 0, width: 1920, height: 1080 }
    const state = stubVideo({ rect })
    setup()
    pointAt(sample[0])
    flushFrames()
    state.sets.length = 0
    state.currentTime = 0
    // با اسکرول، قاب ۲۰۰px پایین می‌رود؛ همان نقطهٔ صفحه حالا زاویهٔ دیگری دارد
    rect.top = 200
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })
    flushFrames()
    expect(state.sets).toHaveLength(1)
    expect(state.sets[0]).not.toBe(sampleTime)
    state.sets.length = 0
    state.currentTime = 0
    rect.top = 0
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    flushFrames()
    expect(state.sets).toEqual([sampleTime])
  })

  it('resize یا اسکرول پیش از هر حرکت ماوس کاری نمی‌کند', () => {
    const state = stubVideo()
    setup()
    act(() => {
      window.dispatchEvent(new Event('resize'))
      window.dispatchEvent(new Event('scroll'))
    })
    expect(rafQueue).toHaveLength(0)
    expect(state.sets).toEqual([])
  })

  it('در موبایل loop و پخش خودکار دارد و حرکت ماوس را نادیده می‌گیرد', () => {
    const state = stubVideo()
    const { video } = setup({ isMobile: true })
    expect(video.loop).toBe(true)
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled()
    pointAt(sample[0])
    flushFrames()
    expect(state.sets).toEqual([])
  })

  it('اگر مرورگر پخش خودکار را رد کند بی‌صدا فریم اول می‌ماند', async () => {
    stubVideo()
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(new DOMException('blocked', 'NotAllowedError'))
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    setup({ isMobile: true })
    await new Promise((resolve) => setTimeout(resolve, 0))
    process.off('unhandledRejection', unhandled)
    expect(unhandled).not.toHaveBeenCalled()
  })

  it('با prefers-reduced-motion در موبایل پخش نمی‌شود و متوقف می‌ماند', () => {
    stubVideo()
    setup({ isMobile: true, isReduced: true })
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
  })

  it('با تغییر media query از دسکتاپ به موبایل پخش شروع و loop روشن می‌شود', () => {
    stubVideo()
    const { video } = setup()
    expect(video.loop).toBe(false)
    mobile.matches = true
    act(() => mobile.listeners.forEach((cb) => cb()))
    expect(video.loop).toBe(true)
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
  })

  it('تغییر reduced-motion هم حالت را دوباره ارزیابی می‌کند', () => {
    stubVideo()
    const { video } = setup({ isMobile: true })
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
    reduced.matches = true
    act(() => reduced.listeners.forEach((cb) => cb()))
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1)
    expect(video.loop).toBe(true)
  })

  it('بدون matchMedia (SSR/محیط قدیمی) مثل دسکتاپ بدون کاهش حرکت رفتار می‌کند', () => {
    const state = stubVideo()
    vi.stubGlobal('matchMedia', undefined)
    const { container } = render(<HeroBackground />)
    expect(container.querySelector('video')!.loop).toBe(false)
    pointAt(sample[0])
    flushFrames()
    expect(state.sets).toEqual([sampleTime])
  })

  it('با unmount شنوندهٔ ماوس و media query را برمی‌دارد و فریم معلق را لغو و بی‌اثر می‌کند', () => {
    const state = stubVideo()
    const { view } = setup()
    pointAt(sample[0])
    expect(rafQueue).toHaveLength(1)
    view.unmount()
    expect(cancelAnimationFrame).toHaveBeenCalled()
    expect(mobile.listeners.size).toBe(0)
    expect(reduced.listeners.size).toBe(0)
    flushFrames()
    expect(state.sets).toEqual([])
    pointAt(sample[0])
    expect(rafQueue).toHaveLength(0)
  })
})
