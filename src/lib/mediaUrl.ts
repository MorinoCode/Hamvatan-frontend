import { env } from '@/config/env'

/**
 * تبدیل مسیر نسبی مدیای API (`/api/media/...`) به نشانی مطلق در بیلد Capacitor.
 * در وب (`env.apiOrigin === ''`) یا برای URLهای خارجی/data، ورودی دست‌نخورده می‌ماند.
 */
export function resolveMediaUrl(url: string, apiOrigin: string = env.apiOrigin): string {
  if (!url || !apiOrigin) return url
  if (/^\/api\/(?:media|uploads)\//i.test(url)) {
    return `${apiOrigin.replace(/\/+$/, '')}${url}`
  }
  return url
}
