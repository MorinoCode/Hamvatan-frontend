import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * بازگرداندن موقعیت اسکرول در ناوبری تاریخچه (Back/Forward) و رفتن به بالای
 * صفحه در مسیر تازه.
 *
 * پیش از این `Layout` روی هر تغییر `pathname` صریحاً `scrollTo(0)` می‌زد؛
 * نتیجه این بود که کاربر فهرست را تا کارت دهم پایین می‌آمد، جزئیات را باز
 * می‌کرد و با Back دوباره به بالای فهرست پرت می‌شد. برای فهرست‌های keyset
 * (که ترتیبشان پایدار است و عضو تازه‌ای به بالا اضافه نمی‌شود) همان موقعیت
 * قبلی دقیقاً همان چیزی است که کاربر انتظار دارد.
 *
 * قواعد:
 * - هر ورودی تاریخچه با `location.key` شناخته می‌شود؛ موقعیتش در طول اقامت
 *   کاربر با شنوندهٔ `scroll` ثبت می‌شود (نه لحظهٔ ترک صفحه: اگر صفحهٔ مقصد
 *   کوتاه باشد مرورگر پیش از effect ما اسکرول را کلمپ می‌کند و مقدار لحظهٔ
 *   ترک دیگر موقعیت واقعی صفحهٔ قبلی نیست).
 * - `POP` (Back/Forward): اگر برای آن ورودی موقعیتی ثبت شده باشد همان
 *   برمی‌گردد؛ مقصدِ دیده‌نشده از بالای صفحه شروع می‌شود.
 * - `PUSH`/`REPLACE`: فقط وقتی `pathname` عوض شود صفحه به بالا می‌رود. تغییر
 *   فقط کوئری (فیلتر، صفحه‌بندی درون‌صفحه‌ای) اسکرول را جابه‌جا نمی‌کند؛
 *   `Pagination` خودش بعد از رسیدن داده فوکوس/اسکرول نتایج را مدیریت می‌کند.
 * - `history.scrollRestoration` روی `manual` است تا مرورگر در ناوبری داخلی
 *   SPA همزمان با ما اسکرول را جابه‌جا نکند (دو بازگردانی = پرش).
 *
 * بهینه‌سازی‌ها (BUG-01-11):
 * - throttling رویداد scroll (16ms / ~60fps) برای کاهش هزینه CPU.
 * - re-clamp عند تغییر ارتفاع محتوا (ResizeObserver) برای جلوگیری از پرش
 *   موقعیت اسکرول پس از لود محتوای دینامیک.
 *
 * حافظه به نمونهٔ همین Layout (طول عمر کل نشست SPA) محدود است و سقف دارد،
 * پس ناوبری طولانی حافظه را رشد نمی‌دهد.
 */
const MAX_REMEMBERED_ENTRIES = 50
const SCROLL_THROTTLE_MS = 16 // ~60fps throttling

function remember(positions: Map<string, number>, key: string, y: number): void {
  // حذف و درج دوباره، کلید را «تازه‌ترین» می‌کند تا حذف قدیمی‌ترین درست کار کند.
  positions.delete(key)
  positions.set(key, y)
  while (positions.size > MAX_REMEMBERED_ENTRIES) {
    // شرط حلقه تضمین می‌کند کلیدی هست؛ گارد «undefined» مرده بود.
    positions.delete(positions.keys().next().value!)
  }
}

/**
 * اسکرول به موقعیت خواسته‌شده، محدود به ارتفاع واقعی سند.
 * کلمپ لازم است چون صفحهٔ مقصد ممکن است هنوز کامل رندر نشده باشد.
 */
function scrollToY(y: number): void {
  const maxTop = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  window.scrollTo({ top: Math.max(0, Math.min(y, maxTop)), behavior: 'instant' })
}

function throttle<T extends (...args: unknown[]) => void>(
  fn: T,
  ms: number,
): T {
  let lastCall = 0
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  return ((...args: Parameters<T>) => {
    const now = Date.now()
    if (now - lastCall >= ms) {
      lastCall = now
      fn(...args)
    } else if (!timeoutId) {
      timeoutId = setTimeout(() => {
        timeoutId = null
        lastCall = Date.now()
        fn(...args)
      }, ms - (now - lastCall))
    }
  }) as T
}

export function useScrollRestoration(): void {
  const { key, pathname } = useLocation()
  const navigationType = useNavigationType()
  const positionsRef = useRef(new Map<string, number>())
  // برای اینکه تغییر فقط کوئری، اسکرول کاربر را صفر نکند.
  const lastPathnameRef = useRef(pathname)

  // مرورگر نباید خودش در ناوبری داخلی SPA اسکرول را برگرداند؛ فقط ما این کار
  // را با کلید همان ورودی تاریخچه انجام می‌دهیم.
  useEffect(() => {
    if (!('scrollRestoration' in history)) return
    const previous = history.scrollRestoration
    history.scrollRestoration = 'manual'
    return () => {
      history.scrollRestoration = previous
    }
  }, [])

  // ثبت موقعیت ورودی فعال؛ عمداً در mount چیزی ثبت نمی‌شود تا موقعیت ذخیره‌شدهٔ
  // مقصد POP پیش از بازگردانی با مقدار صفحهٔ فعلی بازنویسی نشود.
  useEffect(() => {
    const record = throttle(
      () => remember(positionsRef.current, key, window.scrollY),
      SCROLL_THROTTLE_MS,
    )
    window.addEventListener('scroll', record, { passive: true })
    return () => window.removeEventListener('scroll', record)
  }, [key])

  // Re-clamp اسکرول عند تغییر ارتفاع محتوای صفحه (مثلاً لود عکس‌ها).
  // استفاده از ResizeObserver روی document.documentElement برای ردیابی تغییر ارتفاع.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const saved = positionsRef.current.get(key)
      if (saved !== undefined) {
        scrollToY(saved)
      }
    })
    observer.observe(document.documentElement)
    return () => observer.disconnect()
  }, [key])

  useEffect(() => {
    const pathnameChanged = lastPathnameRef.current !== pathname
    lastPathnameRef.current = pathname

    if (navigationType === 'POP') {
      const saved = positionsRef.current.get(key)
      if (saved !== undefined) {
        scrollToY(saved)
        return
      }
      // مقصدی که در این نشست دیده نشده (مثلاً اولین ورود): بالای صفحه.
      if (pathnameChanged) scrollToY(0)
      return
    }

    if (pathnameChanged) scrollToY(0)
  }, [key, pathname, navigationType])
}