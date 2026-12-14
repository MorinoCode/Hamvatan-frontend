import type { QueryClient, QueryKey } from '@tanstack/react-query'

/**
 * تنها محل تصمیم «آیا این دستگاه/اتصال اجازهٔ پیش‌واکشی دارد؟».
 *
 * همهٔ هوک‌های پیش‌واکشی با قصد (جزئیات خبر/آگهی کاری/آگهی متفرقه/کسب‌وکار) از
 * همین توابع می‌گذرند، نه از گاردهای کپی‌شده در هر کامپوننت یا هوک.
 *
 * - `navigator.connection.saveData`: کاربر خودش صرفه‌جویی داده را خواسته.
 * - `effectiveType` = `slow-2g`/`2g`: یک درخواست اضافه روی اتصال کند یعنی
 *   رقابت با خود صفحه.
 * - `prefers-reduced-data: reduce`: سیستم/مرورگر همین را می‌خواهد.
 *
 * این سه گارد برای **همهٔ ژست‌ها** اجباری‌اند؛ `canPrefetchOnHover` علاوه بر
 * آن‌ها شرط اشاره‌گر دقیق را هم می‌گذارد.
 */
export function canPrefetch(): boolean {
  if (typeof navigator === 'undefined') return false
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection
  if (connection?.saveData) return false
  if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return false
  if (mediaMatches('(prefers-reduced-data: reduce)')) return false
  return true
}

/**
 * هاور/فوکوس فقط روی دستگاه اشاره‌گر-دقیق معنا دارد: `pointer: coarse`،
 * `hover: none` یا نبودِ `pointer: fine` یعنی دستگاه لمسی/بی‌هاور؛ آن‌جا هاور
 * وجود ندارد و فوکوس معمولاً نتیجهٔ همان کلیک است، نه «قصد» زودهنگام. برای
 * همان دستگاه‌ها ژست درست `canPrefetchOnPress` است (لمس ⇒ کلیک حتمی).
 */
export function canPrefetchOnHover(): boolean {
  if (!canPrefetch()) return false
  if (mediaMatches('(pointer: coarse)') || mediaMatches('(hover: none)')) return false
  // بدون matchMedia (تست/SSR/مرورگر قدیمی) پیش‌فرضِ امن همان دسکتاپ است.
  return mediaMatches('(pointer: fine)') ?? true
}

/**
 * لمس/فشردن (`pointerdown`/`touchstart`) در همهٔ دستگاه‌ها «قصد ناوبری» است، نه
 * حدس: کاربر انگشت/دکمه را گذاشته و کارت را رها نمی‌کند تا کلیک شود. پس شرط
 * `pointer: fine` این‌جا لازم نیست؛ فقط همان گاردهای هزینه (که در `canPrefetch`
 * هستند) اعمال می‌شود تا روی موبایل هم تأخیر کلیک کم شود.
 */
export function canPrefetchOnPress(): boolean {
  return canPrefetch()
}

/**
 * ارزیابی یک media query؛ `null` یعنی محیط آن را نمی‌شناسد (مرورگر قدیمی،
 * jsdom، SSR). در آن حالت تصمیم با گاردهای دیگر است، نه با فرض «لمسی».
 */
function mediaMatches(query: string): boolean | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  return window.matchMedia(query).matches
}

/** staleTime پیش‌فرض کلاینت (`lib/queryClient.ts`)، برای وقتی تنظیمات تابعی باشد. */
const FALLBACK_STALE_TIME_MS = 60 * 1000

/** همان staleTime‌ای که کوئری صفحهٔ مقصد با آن اجرا می‌شود. */
export function staleTimeOf(queryClient: QueryClient): number {
  const configured = queryClient.getDefaultOptions().queries?.staleTime
  return typeof configured === 'number' ? configured : FALLBACK_STALE_TIME_MS
}

/**
 * آیا همین حالا ارزش فرستادن درخواست را دارد؟
 * - درخواست در جریان: نه (dedupe خود react-query هم همین کار را می‌کند).
 * - دادهٔ تازه و نامعتبرنشده: نه (کلیک بعدی همان را نشان می‌دهد).
 * - دادهٔ کهنه/نامعتبر: بله؛ صفحهٔ مقصد هم روی mount همین را می‌خواست.
 */
export function shouldPrefetch(queryClient: QueryClient, queryKey: QueryKey): boolean {
  const state = queryClient.getQueryState(queryKey)
  if (!state) return true
  if (state.fetchStatus === 'fetching') return false
  if (state.status !== 'success') return true
  if (state.isInvalidated) return true
  return Date.now() - state.dataUpdatedAt >= staleTimeOf(queryClient)
}

/** مقایسهٔ مسیر بدون اسلش پایانی و با اسلاگ کدگذاری‌شده/نشده. */
export function pathnameMatches(pathname: string | undefined, target: string): boolean {
  if (!pathname) return false
  const normalize = (value: string) => value.replace(/\/+$/, '')
  try {
    return normalize(pathname) === normalize(target) ||
      normalize(decodeURIComponent(pathname)) === normalize(decodeURIComponent(target))
  } catch {
    return normalize(pathname) === normalize(target)
  }
}
