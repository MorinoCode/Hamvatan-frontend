import { QueryClient } from '@tanstack/react-query'
import { isCanceledError } from '@/services/apiClient'

// سیاست پیش‌فرض برای سایت خبری/آگهی:
// - staleTime کوتاه چون محتوا تغییر می‌کند
// - retry محدود تا خطای سرور، کاربر را در حالت لودینگ گیر نیندازد
// - تأخیر نمایی + jitter تا وقتی سرور تحت فشار است، همهٔ کلاینت‌ها هم‌زمان
//   موج دوم درخواست‌ها را نفرستند (thundering herd)
//
// سازندهٔ جدا لازم است تا تست‌ها هم با همان سیاست واقعی (نه یک کلاینت ساختگی)
// اجرا شوند.

const MAX_RETRIES = 1
const BASE_RETRY_DELAY_MS = 500
const MAX_RETRY_DELAY_MS = 8 * 1000

/**
 * فقط خطاهای گذرا تلاش دوباره دارند:
 * - ۴xx (مثل 404/422) با تکرار درست نمی‌شود؛ جز 408 (timeout) و 429 (rate limit).
 * - درخواست قطع‌شده (AbortSignal) دوباره فرستاده نمی‌شود.
 * - خطای شبکه/5xx یک بار دیگر، با تأخیر تصادفی، امتحان می‌شود.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false
  if (isCanceledError(error)) return false
  // خطای hydrate‌شده از SSR شیء ساده است، نه نمونهٔ ApiError؛ status را
  // مستقل از کلاس می‌خوانیم تا ۴۱۰/۴۰۴ دوباره تلاش نشود.
  if (error && typeof error === 'object') {
    const status = (error as { status?: unknown }).status
    if (typeof status === 'number') {
      const transient = status === 408 || status === 429
      if (status >= 400 && status < 500 && !transient) return false
    }
  }
  return true
}

/**
 * تأخیر تلاش دوباره: نمایی با «equal jitter» — نصف سقف ثابت و نصف تصادفی.
 * تلاش اول ۲۵۰–۵۰۰ms، دوم ۵۰۰–۱۰۰۰ms و … تا سقف ۸ ثانیه. تصادفی بودن باعث
 * می‌شود کلاینت‌هایی که هم‌زمان خطا گرفتند در یک لحظه برنگردند.
 */
export function retryDelay(attemptIndex: number): number {
  const ceiling = Math.min(
    MAX_RETRY_DELAY_MS,
    BASE_RETRY_DELAY_MS * 2 ** Math.max(0, attemptIndex),
  )
  return Math.round(ceiling / 2 + Math.random() * (ceiling / 2))
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        gcTime: 5 * 60 * 1000,
        retry: shouldRetryQuery,
        retryDelay,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  })
}

export const queryClient = createQueryClient()
