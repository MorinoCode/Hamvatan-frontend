import { describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { ApiError, apiClient, isCanceledError } from '@/services/apiClient'
import { createQueryClient, retryDelay, shouldRetryQuery } from '@/lib/queryClient'

// سیاست retry فقط با همین دو تابع تعریف می‌شود؛ تست مستقیماً همان‌ها را صدا می‌زند
// و در آخر مطمئن می‌شود کلاینت واقعی هم همین‌ها را نصب کرده است.

/**
 * jitter واقعی از Math.random می‌آید؛ در تست با یک LCG بذرخورده جایگزین می‌شود تا
 * نمونه‌ها هر بار همان نمونه‌ها باشند. مقادیر همچنان پراکنده و تصادفی‌اند (۰ تا ۱),
 * پس چیزی از ادعای «تصادفی است» کم نمی‌شود؛ فقط دیگر نتیجه به شانس اجرا وابسته نیست.
 */
function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

describe('سیاست retry — backoff و jitter', () => {
  it('خطای شبکه و ۵xx یک بار دیگر و نه بیشتر تلاش می‌شوند', () => {
    expect(shouldRetryQuery(0, new ApiError('خطای سرور (503)', { status: 503 }))).toBe(true)
    expect(shouldRetryQuery(0, new ApiError('ارتباط با سرور برقرار نشد'))).toBe(true)
    expect(shouldRetryQuery(1, new ApiError('خطای سرور (503)', { status: 503 }))).toBe(false)
    expect(shouldRetryQuery(1, new Error('boom'))).toBe(false)
  })

  it('۴xx (جز 408/429) و درخواست قطع‌شده تکرار نمی‌شوند', () => {
    expect(shouldRetryQuery(0, new ApiError('خطای سرور (404)', { status: 404 }))).toBe(false)
    expect(shouldRetryQuery(0, new ApiError('خطای سرور (422)', { status: 422 }))).toBe(false)
    expect(shouldRetryQuery(0, new ApiError('خطای سرور (401)', { status: 401 }))).toBe(false)
    expect(shouldRetryQuery(0, new ApiError('خطای سرور (408)', { status: 408 }))).toBe(true)
    expect(shouldRetryQuery(0, new ApiError('خطای سرور (429)', { status: 429 }))).toBe(true)
    expect(shouldRetryQuery(0, new ApiError('درخواست لغو شد', { code: 'canceled' }))).toBe(false)
  })

  it('تأخیر نمایی است، سقف دارد و تصادفی (jitter) است', () => {
    const random = vi.spyOn(Math, 'random')
    try {
      // ۱. لبه‌های دقیق «equal jitter»: نصف سقف ثابت، نصف تصادفی.
      //    این دو مقدار تصادفی را دو سر بازه می‌گذارند تا فرمول دقیقاً قفل شود.
      random.mockReturnValue(0)
      expect(retryDelay(0)).toBe(250)
      expect(retryDelay(1)).toBe(500)
      expect(retryDelay(10)).toBe(4000)

      random.mockReturnValue(0.9999999)
      expect(retryDelay(0)).toBe(500)
      expect(retryDelay(1)).toBe(1000)
      expect(retryDelay(10)).toBe(8000)

      // ۲. نمونه‌های بذرخورده: بازه‌ها، سقف و پراکندگی.
      random.mockImplementation(seededRandom(20260201))
      const sample = (attempt: number) => Array.from({ length: 200 }, () => retryDelay(attempt))

      const first = sample(0)
      expect(Math.min(...first)).toBeGreaterThanOrEqual(250)
      expect(Math.max(...first)).toBeLessThanOrEqual(500)

      const second = sample(1)
      expect(Math.min(...second)).toBeGreaterThanOrEqual(500)
      expect(Math.max(...second)).toBeLessThanOrEqual(1000)

      // تأخیر تصادفی است، نه عدد ثابت: حداقل دو مقدار متفاوت در نمونه.
      expect(new Set(first).size).toBeGreaterThan(1)
      expect(new Set(second).size).toBeGreaterThan(1)

      // بازه‌های تلاش‌های پیاپی هم‌پوشانی ندارند؛ تلاش دوم هرگز از تلاش اول
      // کمتر نیست. (`>` اکید نادرست بود: هر دو بازه شامل ۵۰۰ هستند و jitter
      // می‌تواند دقیقاً به لبه برسد؛ برابری در همان یک نقطه مجاز است.)
      expect(Math.min(...second)).toBeGreaterThanOrEqual(Math.max(...first))

      // سقف ۸ ثانیه: تلاش‌های بزرگ‌تر از ۴ هم همان بازهٔ ۴۰۰۰–۸۰۰۰ را دارند.
      const capped = sample(10)
      expect(Math.min(...capped)).toBeGreaterThanOrEqual(4000)
      expect(Math.max(...capped)).toBeLessThanOrEqual(8000)
      const farCapped = sample(20)
      expect(Math.min(...farCapped)).toBeGreaterThanOrEqual(4000)
      expect(Math.max(...farCapped)).toBeLessThanOrEqual(8000)
    } finally {
      random.mockRestore()
    }
  })

  it('کلاینت واقعی ساخته‌شده همان سیاست را دارد', () => {
    const queries = createQueryClient().getDefaultOptions().queries ?? {}
    expect(queries.retry).toBe(shouldRetryQuery)
    expect(queries.retryDelay).toBe(retryDelay)
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(0)
  })
})

describe('AbortSignal — خطای لغو از خطای شبکه جدا می‌شود', () => {
  it('قطع درخواست ApiError با کد canceled می‌دهد', async () => {
    const adapter = () => Promise.reject(new axios.CanceledError('canceled'))
    const error = await apiClient.get('/probe', { adapter }).catch((value: unknown) => value)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe('canceled')
    expect((error as ApiError).message).toBe('درخواست لغو شد')
    expect(isCanceledError(error)).toBe(true)
    // پس retry هم نمی‌شود.
    expect(shouldRetryQuery(0, error)).toBe(false)
  })

  it('خطای شبکه/تایم‌اوت همچنان خطای شبکه می‌ماند', async () => {
    const adapter = () =>
      Promise.reject(Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }))
    const error = await apiClient.get('/probe', { adapter }).catch((value: unknown) => value)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBeUndefined()
    expect((error as ApiError).message).toBe('ارتباط با سرور برقرار نشد')
    expect(isCanceledError(error)).toBe(false)
    expect(shouldRetryQuery(0, error)).toBe(true)
  })
})
