import { useEffect, useRef, useState } from 'react'
import { trackAdImpression } from '@/services/adsService'
import type { Ad } from '@/types'
import type { AdPlacement } from '@/constants/adPlacements'

// معیار دیده‌شدن (شبیه MRC): ≥۵۰٪ مساحت آگهی در دید، یا ≥۵۰٪ ارتفاع viewport برای
// بنرهای بلند. عنصر با مساحت صفر هرگز دیده‌شده حساب نمی‌شود. هر آگهی در طول عمر
// صفحه فقط یک بار ثبت می‌شود. خروجی یک «callback ref» است.
const VISIBLE_RATIO = 0.5
// آستانه‌های ریز تا بنر بلند هم هنگام رسیدن به ۵۰٪ ارتفاع viewport callback بگیرد.
const THRESHOLDS = Array.from({ length: 21 }, (_, index) => index / 20)

interface Size {
  width: number
  height: number
}

function isViewable(element: Size, visible: Size, viewportHeight: number): boolean {
  const elementArea = element.width * element.height
  if (elementArea <= 0 || viewportHeight <= 0) return false
  const visibleArea = Math.max(0, visible.width) * Math.max(0, visible.height)
  return visibleArea >= elementArea * VISIBLE_RATIO || visible.height >= viewportHeight * VISIBLE_RATIO
}

function isEntryViewable(entry: IntersectionObserverEntry): boolean {
  if (!entry.isIntersecting) return false
  const viewportHeight = entry.rootBounds?.height || window.innerHeight
  return isViewable(entry.boundingClientRect, entry.intersectionRect, viewportHeight)
}

// مرورگر بدون IntersectionObserver: بررسی با getBoundingClientRect.
function isElementViewable(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect()
  const viewHeight = window.innerHeight || document.documentElement.clientHeight
  const viewWidth = window.innerWidth || document.documentElement.clientWidth
  const visible = {
    width: Math.min(rect.right, viewWidth) - Math.max(rect.left, 0),
    height: Math.min(rect.bottom, viewHeight) - Math.max(rect.top, 0),
  }
  return isViewable(rect, visible, viewHeight)
}

export function useAdImpression(adId: Ad['id'], placement?: AdPlacement) {
  // ref در فاز commit وصل می‌شود، قبل از useEffect؛ پس المان در state می‌ماند و
  // observer داخل effect ساخته می‌شود (با تغییر adId هم دوباره وصل می‌شود).
  const [element, setElement] = useState<HTMLElement | null>(null)
  const firedAdRef = useRef<Ad['id'] | null>(null)

  useEffect(() => {
    if (!element || !adId || firedAdRef.current === adId) return

    const fire = () => {
      if (firedAdRef.current === adId) return
      firedAdRef.current = adId
      if (placement) void trackAdImpression(adId, placement)
      else void trackAdImpression(adId)
    }

    if (typeof IntersectionObserver === 'undefined') {
      const check = () => {
        if (!isElementViewable(element)) return
        fire()
        cleanup()
      }
      const cleanup = () => {
        window.removeEventListener('scroll', check)
        window.removeEventListener('resize', check)
      }
      window.addEventListener('scroll', check, { passive: true })
      window.addEventListener('resize', check)
      check()
      return cleanup
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(isEntryViewable)) return
        fire()
        observer.disconnect()
      },
      { threshold: THRESHOLDS },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element, adId, placement])

  return setElement
}
