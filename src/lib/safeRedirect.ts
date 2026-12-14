import { ROUTES } from '@/config/routes'

/**
 * مقصد بعد از ورود از `location.state.from`؛ فقط مسیر داخلی همین سایت.
 * `//host` و `/\host` (که مرورگر `//host` می‌خواند) و نویسهٔ کنترلی رد می‌شوند.
 */
export function safeRedirectTarget(value: unknown, fallback: string = ROUTES.account): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return fallback
  // eslint-disable-next-line no-control-regex -- نویسهٔ کنترلی عمداً رد می‌شود
  if (value.startsWith('//') || value.startsWith('/\\') || /[\u0000-\u001f\u007f]/.test(value)) return fallback
  return value
}
