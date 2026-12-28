import { hasControlChar } from '@/lib/url'

/**
 * نشانی تازهٔ محتوایی که اسلاگش عوض شده است.
 *
 * slug خبر و کسب‌وکار در پنل قابل ویرایش است. API هنگام ۴۰۴ روی یک نشانی قدیمی،
 * مقصد را در `details.movedTo` می‌فرستد (کد `moved`)؛ این تابع همان را می‌خواند
 * تا SSR به‌جای صفحهٔ ۴۰۴، ۳۰۱ دائمی به نشانی فعلی بدهد و اعتبار بک‌لینک‌های
 * قبلی از دست نرود.
 *
 * فقط مسیر نسبیِ امن پذیرفته می‌شود: مقدار از سرور می‌آید، ولی چون در هدر
 * `Location` می‌نشیند، `//host` (پروتکل‌نسبی) هم رد می‌شود تا ریدایرکت باز
 * ساخته نشود. روی کلاینت خطا معمولاً `ApiError` است و در وضعیت hydrate‌شدهٔ SSR
 * شیء ساده؛ پس به کلاس وابسته نیستیم (مثل `expiredListingDetails`).
 */
export function movedListingPath(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null
  const candidate = error as { status?: unknown; details?: unknown }
  if (candidate.status !== 404) return null

  const details = candidate.details
  if (!details || typeof details !== 'object') return null
  const movedTo = (details as Record<string, unknown>).movedTo

  if (typeof movedTo !== 'string') return null
  if (!movedTo.startsWith('/') || movedTo.startsWith('//')) return null
  if (movedTo.includes('\\') || movedTo.includes('://') || hasControlChar(movedTo) || /\s/.test(movedTo)) {
    return null
  }
  return movedTo
}
