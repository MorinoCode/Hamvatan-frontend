import { useCallback, useEffect, useRef } from 'react'
import { trackAdImpression } from '@/services/adsService'
import type { Ad } from '@/types'
import type { AdPlacement } from '@/constants/adPlacements'

// نمایش آگهی ثبت می‌شود زمانی که دست‌کم ۵۰٪ از آن در دید باشد (یا nearly-viewed
// برای بنرهای بلند)، و هر آگهی در طول عمر صفحه فقط یک بار ثبت می‌شود.
// خروجی یک «callback ref» است.
// MRC-style criteria: ≥50% of ad area OR ≥50% of viewport height for oversized elements.
export function useAdImpression(adId: Ad['id'], placement?: AdPlacement) {
  const observerRef = useRef<IntersectionObserver | null>(null)
  const firedRef = useRef(false)
  const mountedRef = useRef(false)
  const elementRef = useRef<HTMLElement | null>(null)

  // ریست firedRef وقتی adId تغییر می‌کند تا تکرار در همان صفحه برای آگهی جدید کار کند.
  useEffect(() => {
    firedRef.current = false
    mountedRef.current = true
  }, [adId])

  const checkViewability = useCallback(
    (element: HTMLElement): boolean => {
      const rect = element.getBoundingClientRect()
      const viewHeight = window.innerHeight || document.documentElement.clientHeight
      const viewWidth = window.innerWidth || document.documentElement.clientWidth
      const intersectWidth = Math.min(rect.right, viewWidth) - Math.max(rect.left, 0)
      const intersectHeight = Math.min(rect.bottom, viewHeight) - Math.max(rect.top, 0)
      const intersectArea = Math.max(0, intersectWidth) * Math.max(0, intersectHeight)
      const elementArea = rect.width * rect.height
      if (elementArea <= 0 || viewHeight <= 0 || viewWidth <= 0) return false
      // MRC-style: ≥50% of ad area OR ≥50% of viewport height for oversized elements
      return intersectArea >= elementArea * 0.5 || intersectHeight >= viewHeight * 0.5
    },
    []
  )

  const tryFire = useCallback(
    (element: HTMLElement) => {
      if (firedRef.current || !mountedRef.current) return false
      if (checkViewability(element)) {
        firedRef.current = true
        if (placement) void trackAdImpression(adId, placement)
        else void trackAdImpression(adId)
        return true
      }
      return false
    },
    [adId, placement, checkViewability]
  )

  const attach = useCallback(
    (element: HTMLElement | null) => {
      observerRef.current?.disconnect()
      observerRef.current = null
      elementRef.current = element

      if (!element || !adId || firedRef.current || !mountedRef.current) return

      // Fallback for browsers without IntersectionObserver
      if (typeof IntersectionObserver === 'undefined') {
        mountedRef.current = false
        // Check immediately and on scroll/resize
        const checkAndFire = () => {
          if (elementRef.current && tryFire(elementRef.current)) {
            // Clean up event listeners after firing
            window.removeEventListener('scroll', checkAndFire)
            window.removeEventListener('resize', checkAndFire)
          }
        }
        checkAndFire()
        window.addEventListener('scroll', checkAndFire)
        window.addEventListener('resize', checkAndFire)
        return () => {
          window.removeEventListener('scroll', checkAndFire)
          window.removeEventListener('resize', checkAndFire)
        }
      }

      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting || firedRef.current) continue
            const ratio = entry.intersectionRatio
            // ۵۰٪ از رویتributet عنصر
            if (ratio >= 0.5) {
              firedRef.current = true
              if (placement) void trackAdImpression(adId, placement)
              else void trackAdImpression(adId)
              observer.disconnect()
            }
          }
        },
        { threshold: [0, 0.5] },
      )

      observer.observe(element)
      observerRef.current = observer

      // Also check immediately in case element is already visible
      tryFire(element)
    },
    [adId, placement, tryFire],
  )

  useEffect(() => () => observerRef.current?.disconnect(), [])

  return attach
}