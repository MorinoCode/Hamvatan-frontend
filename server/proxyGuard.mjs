/**
 * گاردهای امنیتی لایهٔ پروکسی و SSR در `origin.mjs`.
 *
 * - فقط request-target به‌شکل origin-form (`/path?query`) پذیرفته می‌شود (جلوگیری
 *   از absolute-form، `//host` و `\` در فوروارد به بک‌اند یا ریدایرکت).
 * - پیش از بررسی مسیرهای خصوصی API و SSR، percent-encoding و اسلش‌های تکراری
 *   نرمال می‌شوند تا `/api/%61dmin` یا `/api//alerts/<tok>` از گارد کش نگریزد.
 * - درخواست‌های موبایل دارای `X-App-Platform` / `X-App-Version` هرگز از کش وب
 *   سرو نمی‌شوند تا گیت `426`/`503` بک‌اند دور زده نشود.
 */

export const PRIVATE_API_PREFIXES = [
  '/api/auth',
  '/api/admin',
  '/api/me',
  '/api/my',
  '/api/account',
  '/api/session',
  '/api/users',
  '/api/alerts',
  '/api/ingest',
  '/api/ad-reports',
  '/api/bookmarks',
  '/api/push',
  '/api/app-config',
  '/api/health',
  '/api/metrics',
]

export const PRIVATE_STATUS_ROUTE =
  /^\/api\/(?:jobs|classifieds|ad-requests)\/status(?:\/|$)/i

export const PRIVATE_SSR_PATTERN =
  /^\/(?:(?:alerts|post-ad\/status)\/|(?:advertise\/status|reset-password|verify-email|account)(?:[/?]|$))/i

export function isSafeOriginFormUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return false
  if (!rawUrl.startsWith('/') || rawUrl.startsWith('//')) return false
  if (rawUrl.includes('\\') || /[\r\n\0]/.test(rawUrl)) return false
  return true
}

export function normalizeSecurityPath(rawPath) {
  const pathOnly = String(rawPath ?? '/').split('?')[0].split('#')[0]
  let decoded = pathOnly
  try {
    decoded = decodeURIComponent(pathOnly)
  } catch {
    // نشانی بدشکل به‌شکل fail-closed خصوصی فرض نمی‌شود؛ از مسیر خام استفاده می‌کنیم.
    decoded = pathOnly
  }
  return decoded.replace(/\/{2,}/g, '/') || '/'
}

export function isPrivateApiPath(pathname) {
  const normalized = normalizeSecurityPath(pathname).toLowerCase()
  if (PRIVATE_STATUS_ROUTE.test(normalized)) return true
  return PRIVATE_API_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  )
}

export function isPrivateSsrPath(urlOrPath) {
  const normalized = normalizeSecurityPath(urlOrPath)
  return PRIVATE_SSR_PATTERN.test(normalized)
}

export function requestCarriesIdentity(req) {
  const headers = req?.headers ?? {}
  return Boolean(headers.authorization || headers.cookie || headers['x-ingest-key'])
}

export function requestCarriesNativeAppHeaders(req) {
  const headers = req?.headers ?? {}
  return Boolean(headers['x-app-platform'] || headers['x-app-version'])
}

export function shouldBypassApiCache(req, pathname) {
  return (
    requestCarriesIdentity(req) ||
    requestCarriesNativeAppHeaders(req) ||
    isPrivateApiPath(pathname)
  )
}

const SCRIPT_ESCAPE = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
}

export function safeJsonForScript(value) {
  return String(value ?? '').replace(/[<>&\u2028\u2029]/g, (ch) => SCRIPT_ESCAPE[ch])
}

// فقط پارامترهایی که واقعاً خروجی SSR صفحه را عوض می‌کنند وارد کلید کش می‌شوند؛
// پارامترهای ناشناس یا ردیابی (`utm_*`, `fbclid`, `?cb=123`) حذف می‌شوند تا
// حملهٔ Cache-Busting نتواند کش SSR را دور بزند و CPU/حافظه را پر کند.
const SSR_CACHE_QUERY_ALLOWLIST = new Set([
  'category',
  'city',
  'q',
  'cursor',
  'trail',
  'limit',
  'page',
  'token',
  'lang',
  'employmentType',
  'remote',
  'priceType',
  'minPrice',
  'maxPrice',
  'sort',
])

export function canonicalizeSsrCacheUrl(pathname, search = '') {
  const cleanPath = String(pathname || '/')
  if (!search || search === '?') return cleanPath
  const params = new URLSearchParams(search)
  const kept = new URLSearchParams()
  const entries = []
  for (const [key, value] of params.entries()) {
    if (SSR_CACHE_QUERY_ALLOWLIST.has(key)) entries.push([key, value])
  }
  if (!entries.length) return cleanPath
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  for (const [key, value] of entries) kept.append(key, value)
  return `${cleanPath}?${kept.toString()}`
}

/**
 * محدودکنندهٔ نرخ سبک و حافظه‌محدود در لایهٔ origin (ضد سیل درخواست به SSR/پروکسی).
 * اگر `max <= 0` باشد غیرفعال است.
 */
export function createIpRateLimiter({ max = 300, windowMs = 60_000, maxKeys = 10_000 } = {}) {
  const buckets = new Map()
  return function check(ip, now = Date.now()) {
    if (!Number.isFinite(max) || max <= 0) return { allowed: true, retryAfterSec: 0 }
    const key = String(ip || 'unknown')
    let entry = buckets.get(key)
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs }
      buckets.set(key, entry)
    }
    entry.count += 1
    if (buckets.size > maxKeys) {
      for (const [candidateKey, candidate] of buckets) {
        if (candidate.resetAt <= now) buckets.delete(candidateKey)
      }
      while (buckets.size > maxKeys) {
        const oldest = buckets.keys().next().value
        if (oldest === undefined) break
        buckets.delete(oldest)
      }
    }
    if (entry.count > max) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      }
    }
    return { allowed: true, retryAfterSec: 0 }
  }
}
