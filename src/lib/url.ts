/**
 * اعتبارسنجی URL برای جلوگیری از XSS از طریق `javascript:`، `data:`، `vbscript:` و پروتکل‌های مخرب.
 * فقط `https:` (و `http:` اگر لازم باشد) را می‌پذیرد.
 */
export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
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
  return isSafeUrl(url) ? url : undefined
}