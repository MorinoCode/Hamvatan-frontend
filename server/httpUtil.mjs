/**
 * ابزارهای پایهٔ HTTP، فشرده‌سازی، هدرهای امنیتی، ETag، Byte-Range و مذاکرهٔ محتوا
 * برای سرور مبدأ (`origin.mjs`).
 */
import { createHash } from 'node:crypto'
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib'

export const COMPRESS_MIN_BYTES = 1024

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
}

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com https://appleid.cdn-apple.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' blob: https:",
    "connect-src 'self' https://accounts.google.com https://appleid.apple.com",
    "frame-src 'self' https://accounts.google.com https://appleid.apple.com",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
    "form-action 'self'",
  ].join('; '),
}

export const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'te',
  'trailer',
  'upgrade',
  'proxy-authenticate',
  'proxy-authorization',
])

export function logLine(fields) {
  console.log(JSON.stringify({ time: new Date().toISOString(), ...fields }))
}

const TOKEN_URL_REDACT =
  /(\/(?:alerts|ad-reports|status\/(?:job|classified)|(?:jobs|classifieds|ad-requests)\/status|advertise\/status|post-ad\/status\/(?:job|classified)|verify-email|reset-password)\/)([^/?#\s]+)/gi
const QUERY_TOKEN_REDACT =
  /([?&](?:[a-z0-9_.-]*(?:token|key|secret|password|sig(?:nature)?)|code)=)([^&#\s]+)/gi

export function redactLogUrl(url) {
  return String(url ?? '')
    .replace(TOKEN_URL_REDACT, '$1[redacted]')
    .replace(QUERY_TOKEN_REDACT, '$1[redacted]')
}

export function bodyEtag(body) {
  return `"${createHash('sha1').update(body).digest('base64url').slice(0, 27)}"`
}

export function rememberBounded(cache, key, value, maxEntries = 64) {
  cache.delete(key)
  cache.set(key, value)
  while (cache.size > maxEntries) {
    cache.delete(cache.keys().next().value)
  }
}

export function preferredEncoding(req) {
  if (req.method === 'HEAD') return null
  const header = String(req.headers['accept-encoding'] ?? '')
  if (/\bbr\b/.test(header)) return 'br'
  if (/\bgzip\b/.test(header)) return 'gzip'
  return null
}

export function compressBuffer(buffer, encoding) {
  if (encoding === 'br') {
    return brotliCompressSync(buffer, {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 },
    })
  }
  return gzipSync(buffer, { level: 6 })
}

export function isCompressible(contentType) {
  const type = String(contentType ?? '').toLowerCase()
  return (
    type.startsWith('text/') ||
    type.includes('json') ||
    type.includes('javascript') ||
    type.includes('xml') ||
    type.includes('svg')
  )
}

/** مقایسهٔ ضعیف ETag (`W/"x"` و `"x"` یکی‌اند). */
export function etagMatches(headerValue, etag) {
  if (!headerValue) return false
  const strip = (tag) => (tag.startsWith('W/') ? tag.slice(2) : tag)
  return String(headerValue)
    .split(',')
    .some((tag) => strip(tag.trim()) === strip(String(etag)))
}

function findHeaderKey(headers, lowerName) {
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === lowerName) return key
  }
  return null
}

/** ادغام مقدار `Vary` بدون پاک‌کردن مقادیر قبلی (مثل `Origin` یا `Authorization`). */
export function mergeVaryHeader(existing, token) {
  const items = String(existing ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  const lower = new Set(items.map((item) => item.toLowerCase()))
  if (!lower.has(token.toLowerCase())) items.push(token)
  return items.join(', ')
}

/**
 * ادغام هدرها با یکتا نگه داشتن کلیدها به‌صورت case-insensitive تا هدرهای
 * حروف کوچک بک‌اند (Fetch `Headers`) با `SECURITY_HEADERS` تکرار نشوند.
 */
export function mergeHeadersCaseInsensitive(base, overrides) {
  const result = { ...base }
  const keyMap = new Map(Object.keys(result).map((key) => [key.toLowerCase(), key]))
  for (const [key, value] of Object.entries(overrides)) {
    const lower = key.toLowerCase()
    const existingKey = keyMap.get(lower)
    if (existingKey && existingKey !== key) {
      delete result[existingKey]
    }
    result[key] = value
    keyMap.set(lower, key)
  }
  return result
}

export function sendBuffer(
  req,
  res,
  { status = 200, headers = {}, body, etag, compress = true, compressed = null },
) {
  const rawBody = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ''), 'utf8')
  const contentTypeKey = findHeaderKey(headers, 'content-type')
  const contentType = contentTypeKey ? headers[contentTypeKey] : undefined
  const allowed = req.method !== 'HEAD' && compress && isCompressible(contentType)
  const encoding = allowed && rawBody.length >= COMPRESS_MIN_BYTES ? preferredEncoding(req) : null
  let payload = rawBody
  if (encoding) {
    if (compressed && compressed[encoding]) {
      payload = compressed[encoding]
    } else {
      payload = compressBuffer(rawBody, encoding)
      if (compressed) compressed[encoding] = payload
    }
  }

  const outgoing = mergeHeadersCaseInsensitive(SECURITY_HEADERS, headers)
  if (etag) {
    const prevEtagKey = findHeaderKey(outgoing, 'etag')
    if (prevEtagKey && prevEtagKey !== 'ETag') delete outgoing[prevEtagKey]
    outgoing.ETag = etag
  }
  if (compress) {
    const prevVaryKey = findHeaderKey(outgoing, 'vary')
    const mergedVary = mergeVaryHeader(prevVaryKey ? outgoing[prevVaryKey] : '', 'Accept-Encoding')
    if (prevVaryKey && prevVaryKey !== 'Vary') delete outgoing[prevVaryKey]
    outgoing.Vary = mergedVary
  }
  if (encoding) {
    const prevEncKey = findHeaderKey(outgoing, 'content-encoding')
    if (prevEncKey && prevEncKey !== 'Content-Encoding') delete outgoing[prevEncKey]
    outgoing['Content-Encoding'] = encoding
  }
  const prevLenKey = findHeaderKey(outgoing, 'content-length')
  if (prevLenKey && prevLenKey !== 'Content-Length') delete outgoing[prevLenKey]
  outgoing['Content-Length'] = String(encoding ? payload.length : rawBody.length)

  res.writeHead(status, outgoing)
  if (req.method === 'HEAD') res.end()
  else res.end(payload)
}

export function parseByteRange(rangeHeader, totalLength) {
  if (totalLength <= 0) return null
  const raw = String(rangeHeader).trim()
  if (!/^bytes=/i.test(raw) || raw.includes(',')) return 'ignore'
  const match = /^bytes=(\d*)-(\d*)$/i.exec(raw)
  if (!match) return 'ignore'
  const [, startStr, endStr] = match
  if (!startStr && !endStr) return null

  let start
  let end
  if (!startStr) {
    const suffix = Number(endStr)
    if (!Number.isInteger(suffix) || suffix <= 0) return null
    start = Math.max(0, totalLength - suffix)
    end = totalLength - 1
  } else {
    start = Number(startStr)
    end = endStr ? Math.min(Number(endStr), totalLength - 1) : totalLength - 1
  }

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    start >= totalLength ||
    start > end
  ) {
    return null
  }
  return { start, end }
}

export function cacheControlFor(pathname) {
  if (pathname === '/sw.js') return 'public, max-age=0, must-revalidate'
  if (pathname.startsWith('/assets/') || pathname.startsWith('/fonts/')) {
    return 'public, max-age=31536000, immutable'
  }
  if (
    pathname === '/manifest.webmanifest' ||
    pathname === '/brand-logo.png' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/og-default.png' ||
    pathname === '/chat-mascot.webp' ||
    pathname === '/hero-poster.webp' ||
    pathname === '/hero-poster-640.webp' ||
    pathname === '/hero-scrub.mp4' ||
    pathname === '/hero-mobile.mp4' ||
    pathname === '/logo.svg' ||
    pathname === '/logo-icon.svg' ||
    pathname.startsWith('/screenshots/') ||
    /^\/icon-[^/]+\.png$/i.test(pathname) ||
    /^\/favicon(?:-[^/]+)?\.[^/]+$/i.test(pathname)
  ) {
    return 'public, max-age=2592000, stale-while-revalidate=2592000'
  }
  return 'public, max-age=0, must-revalidate'
}

function acceptQ(parts, matcher) {
  let best = -1
  for (const part of parts) {
    const [rawType, ...params] = part.split(';').map((s) => s.trim().toLowerCase())
    if (!matcher(rawType)) continue
    let q = 1
    for (const p of params) {
      const [k, v] = p.split('=').map((s) => s.trim())
      if (k === 'q') {
        const parsed = Number(v)
        if (Number.isFinite(parsed)) q = parsed
      }
    }
    if (q > best) best = q
  }
  return best
}

export function wantsHtml(req) {
  const accept = String(req.headers.accept ?? '').trim()
  if (!accept) return true
  const parts = accept.split(',')
  const explicitHtmlQ = acceptQ(parts, (t) => t === 'text/html' || t === 'application/xhtml+xml')
  const effectiveHtmlQ =
    explicitHtmlQ >= 0
      ? explicitHtmlQ
      : Math.max(
          acceptQ(parts, (t) => t === 'text/*'),
          acceptQ(parts, (t) => t === '*/*'),
        )
  const jsonQ = acceptQ(
    parts,
    (t) => t === 'application/json' || /^application\/[^;]+\+json$/.test(t),
  )
  if (jsonQ > 0 && jsonQ > effectiveHtmlQ) return false
  return true
}
