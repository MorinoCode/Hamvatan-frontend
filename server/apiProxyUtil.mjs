/**
 * ابزارهای خالص پروکسی API: تحلیل Cache-Control، بررسی ایمنی Vary، ساخت هدر
 * بالادست و خواندن محدود بدنهٔ درخواست.
 */
import { resolveForwardedClientIp } from './forwardedIp.mjs'

export class PayloadTooLargeError extends Error {
  constructor() {
    super('payload_too_large')
    this.statusCode = 413
  }
}

export function parseCacheControl(value) {
  const directives = String(value ?? '')
    .split(',')
    .map((part) => part.trim().toLowerCase())
  let maxAge
  let sMaxAge
  let staleWhileRevalidate = 0
  let noStore = false
  let noCache = false
  let isPrivate = false
  for (const directive of directives) {
    if (!directive) continue
    if (directive === 'no-store') noStore = true
    if (directive === 'no-cache' || directive.startsWith('no-cache=')) noCache = true
    if (directive === 'private' || directive.startsWith('private=')) isPrivate = true
    if (directive === 'immutable') maxAge = Math.max(maxAge ?? 0, 31_536_000)
    const [name, raw] = directive.split('=')
    const seconds = Number(raw?.replace(/^"|"$/g, ''))
    if (!Number.isFinite(seconds) || seconds < 0) continue
    if (name === 's-maxage') sMaxAge = seconds
    if (name === 'max-age') maxAge = seconds
    if (name === 'stale-while-revalidate') staleWhileRevalidate = Math.max(staleWhileRevalidate, seconds)
  }
  const effectiveMaxAge = noCache ? 0 : (sMaxAge ?? maxAge ?? 0)
  return { maxAge: effectiveMaxAge, staleWhileRevalidate, noStore: noStore || noCache, isPrivate }
}

const UNSAFE_VARY_HEADERS = new Set(['*', 'cookie', 'authorization', 'accept', 'origin'])

function hasUnsafeVary(varyHeader) {
  if (!varyHeader) return false
  const tokens = String(varyHeader)
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
  // کلید کش فقط بر اساس method + URL است؛ Vary روی Accept/Origin/Cookie/Authorization/*
  // می‌تواند نمایش نادرست یا مسمومیت CORS ایجاد کند، پس کش مشترک دور زده می‌شود.
  return tokens.some((token) => UNSAFE_VARY_HEADERS.has(token))
}

export function buildCacheableEntry(upstream, body) {
  if (upstream.headers.get('set-cookie')) return null
  if (hasUnsafeVary(upstream.headers.get('vary'))) return null

  const cacheControl = upstream.headers.get('cache-control') ?? ''
  const parsed = parseCacheControl(cacheControl)
  if (parsed.noStore || parsed.isPrivate || parsed.maxAge <= 0) return null

  const now = Date.now()
  return {
    body,
    contentType: upstream.headers.get('content-type') ?? 'application/octet-stream',
    cacheControl,
    etag: upstream.headers.get('etag'),
    robotsTag: upstream.headers.get('x-robots-tag'),
    corp: upstream.headers.get('cross-origin-resource-policy'),
    vary: upstream.headers.get('vary'),
    compressed: {},
    storedAt: now,
    freshUntil: now + parsed.maxAge * 1000,
    staleUntil: now + (parsed.maxAge + parsed.staleWhileRevalidate) * 1000,
    status: upstream.status,
  }
}

export function buildUpstreamHeaders(req, { trustProxy, trustProxyHops, stripConditional = false } = {}) {
  const headers = {}
  for (const name of [
    'accept',
    'accept-language',
    'authorization',
    'content-type',
    'cookie',
    'origin',
    'referer',
    'sec-fetch-site',
    'sec-fetch-mode',
    'user-agent',
    'x-csrf-token',
    'x-requested-with',
    'x-ingest-key',
    'x-app-platform',
    'x-app-version',
    ...(stripConditional ? [] : ['if-none-match']),
  ]) {
    if (req.headers[name]) headers[name] = req.headers[name]
  }
  headers['accept-encoding'] = 'identity'
  const ip = resolveForwardedClientIp({
    peer: req.socket?.remoteAddress,
    forwardedFor: req.headers['x-forwarded-for'],
    trustConfig: trustProxy,
    hops: trustProxyHops,
  })
  if (ip) headers['x-forwarded-for'] = ip
  return headers
}

export function readRequestBody(req, { maxBodyBytes, bodyReadTimeoutMs }) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let bytes = 0
    const timer = setTimeout(() => {
      cleanup()
      req.destroy()
      reject(new Error('body_read_timeout'))
    }, bodyReadTimeoutMs)

    const onData = (chunk) => {
      bytes += chunk.length
      if (bytes > maxBodyBytes) {
        cleanup()
        req.destroy()
        reject(new PayloadTooLargeError())
        return
      }
      chunks.push(chunk)
    }
    const onEnd = () => {
      cleanup()
      resolve(Buffer.concat(chunks))
    }
    const onError = (err) => {
      cleanup()
      reject(err)
    }
    function cleanup() {
      clearTimeout(timer)
      req.off('data', onData)
      req.off('end', onEnd)
      req.off('error', onError)
    }

    req.on('data', onData)
    req.on('end', onEnd)
    req.on('error', onError)
  })
}
