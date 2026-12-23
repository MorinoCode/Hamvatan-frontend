/**
 * اعتبارسنجی URL برای جلوگیری از XSS از طریق `javascript:`، `data:`، `vbscript:` و پروتکل‌های مخرب.
 * فقط `https:` (و `http:` اگر لازم باشد) را می‌پذیرد.
 */
const PHONE_HREF_PATTERN = /^[+\d][\d\s\-().]{2,31}$/

export function isSafeUrl(url: string): boolean {
  const value = String(url ?? '').trim()
  if (!value || /[\x00-\x1f\x7f]/.test(value)) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * استخراج URL امن یا fallback به undefined اگر نامناسب باشد.
 */
export function safeTargetUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  const trimmed = url.trim()
  return isSafeUrl(trimmed) ? trimmed : undefined
}

export function safePhoneHref(phone: string | null | undefined): string | undefined {
  const trimmed = String(phone ?? '').trim()
  if (!PHONE_HREF_PATTERN.test(trimmed)) return undefined
  return `tel:${trimmed}`
}