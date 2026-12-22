import { useEffect, useRef } from 'react'
import gazeFrames from './gaze-frames.json'

const TAU = Math.PI * 2
const wrappedAngle = (angle: number) => ((angle % TAU) + TAU) % TAU

// زاویه‌ها از مدار واقعی مردمک چشم در کلیپ مرجع کالیبره شده‌اند تا مسیر غیرخطی نگاه دقیق بماند.
function timeForAngle(angle: number) {
  const target = wrappedAngle(angle)
  let nearestTime = gazeFrames[0][1]
  let nearestDistance = Infinity
  for (const [sampleAngle, time] of gazeFrames) {
    const difference = Math.abs(target - sampleAngle)
    const distance = Math.min(difference, TAU - difference)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestTime = time
    }
  }
  return nearestTime + 1 / 240
}

/**
 * لایهٔ پس‌زمینهٔ شخصیت تعاملی هِرو که در دسکتاپ با حرکت نشانگر ماوس
 * فریم متناظر جهت نگاه را انتخاب می‌کند و در موبایل به‌صورت خودکار پخش می‌شود.
 */
export default function HeroBackground() {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    // <video> همیشه رندر می‌شود، پس ref در زمان اجرای effect پر است.
    const video = videoRef.current!

    let frame = 0
    let desiredTime = 0
    let pointer: { x: number; y: number } | null = null
    let disposed = false
    let mobileIdleId: number | null = null
    let mobileTimerId: ReturnType<typeof setTimeout> | null = null

    const hasMatchMedia = typeof window.matchMedia === 'function'
    const mobile = hasMatchMedia ? window.matchMedia('(max-width: 700px)') : null
    const reducedMotion = hasMatchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

    const isMobile = () => Boolean(mobile?.matches)
    const isReducedMotion = () => Boolean(reducedMotion?.matches)

    const ensureLoaded = (preferMobile = isMobile()) => {
      if (disposed) return
      const desiredSrc = preferMobile ? '/hero-mobile.mp4' : '/hero-scrub.mp4'
      if (video.getAttribute('src') !== desiredSrc) {
        video.setAttribute('src', desiredSrc)
        video.preload = 'auto'
        if (typeof video.load === 'function') video.load()
        return
      }
      if (video.preload === 'auto' || video.readyState >= 1) return
      video.preload = 'auto'
      if (typeof video.load === 'function') video.load()
    }

    const seek = () => {
      frame = 0
      if (disposed || isMobile() || video.readyState < 2 || video.seeking) return
      if (Math.abs(video.currentTime - desiredTime) > 1 / 48) {
        const maxTime = Number.isFinite(video.duration) && video.duration > 1 / 24
          ? video.duration - 1 / 24
          : desiredTime
        video.currentTime = Math.min(desiredTime, maxTime)
      }
    }

    const schedule = () => {
      if (!frame) {
        frame = -1
        const id = requestAnimationFrame(seek)
        if (frame === -1) frame = id
      }
    }

    const updateTarget = () => {
      if (isMobile() || !pointer) return
      const rect = video.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const scale = Math.max(rect.width / 1920, rect.height / 1080)
      // هم‌تراز دقیق با object-fit: cover در مرکز فریم برای نقطهٔ میانی چشم‌ها (948, 418).
      const eyeX = rect.left + rect.width / 2 + (948 - 960) * scale
      const eyeY = rect.top + rect.height / 2 + (418 - 540) * scale
      const dx = pointer.x - eyeX
      const dy = pointer.y - eyeY
      if (Math.hypot(dx, dy) > 8) {
        desiredTime = timeForAngle(Math.atan2(dy, dx))
        schedule()
      }
    }

    const move = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY }
      ensureLoaded()
      updateTarget()
    }

    const ready = () => {
      const mobileNow = isMobile()
      video.loop = mobileNow
      if (mobileNow && !isReducedMotion()) {
        ensureLoaded(true)
        void video.play().catch(() => {
          // اگر مرورگر پخش خودکار را ببندد، فریم اول بی‌صدا و سالم نمایش داده می‌شود.
        })
      } else {
        video.pause()
        if (!mobileNow) {
          if (video.getAttribute('src') !== '/hero-scrub.mp4' && !video.seeking) {
            video.setAttribute('src', '/hero-scrub.mp4')
            video.preload = pointer ? 'auto' : 'none'
            if (pointer && typeof video.load === 'function') video.load()
          }
          updateTarget()
          schedule()
        }
      }
    }

    const startMobileDeferred = () => {
      if (disposed || !isMobile() || isReducedMotion() || video.readyState >= 2) return
      if (typeof window.requestIdleCallback === 'function') {
        mobileIdleId = window.requestIdleCallback(() => ensureLoaded(true), { timeout: 1500 })
      } else {
        mobileTimerId = setTimeout(() => ensureLoaded(true), 200)
      }
    }

    const onWindowLoad = () => {
      startMobileDeferred()
    }

    video.addEventListener('seeked', schedule)
    video.addEventListener('loadeddata', ready)
    mobile?.addEventListener('change', ready)
    reducedMotion?.addEventListener('change', ready)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('resize', updateTarget)
    window.addEventListener('scroll', updateTarget, { passive: true })
    if (video.readyState >= 2) {
      ready()
    } else if (isMobile() && !isReducedMotion()) {
      if (document.readyState === 'complete') startMobileDeferred()
      else window.addEventListener('load', onWindowLoad, { once: true })
    }

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      if (mobileIdleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(mobileIdleId)
      }
      if (mobileTimerId !== null) clearTimeout(mobileTimerId)
      window.removeEventListener('load', onWindowLoad)
      video.removeEventListener('seeked', schedule)
      video.removeEventListener('loadeddata', ready)
      mobile?.removeEventListener('change', ready)
      reducedMotion?.removeEventListener('change', ready)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('resize', updateTarget)
      window.removeEventListener('scroll', updateTarget)
    }
  }, [])

  return (
    <div className="home-hero__media" aria-hidden="true">
      <img
        className="home-hero__poster"
        src="/hero-poster.webp"
        srcSet="/hero-poster-640.webp 640w, /hero-poster.webp 960w"
        sizes="(max-width: 700px) 100vw, 960px"
        alt=""
        width={960}
        height={540}
        loading="eager"
        decoding="sync"
        fetchPriority="high"
      />
      <video ref={videoRef} muted playsInline preload="none" poster="/hero-poster.webp" src="/hero-scrub.mp4" />
    </div>
  )
}
