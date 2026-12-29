/**
 * پروکسی و کش مشترک `/api/*` با رعایت `Cache-Control` بک‌اند، single-flight و
 * دور زدن ایمن برای درخواست‌های خصوصی، احراز هویت‌شده و هدرهای اپ موبایل.
 */
import { shouldBypassApiCache } from './proxyGuard.mjs'
import {
  HOP_BY_HOP,
  SECURITY_HEADERS,
  etagMatches,
  logLine,
  mergeVaryHeader,
  sendBuffer,
} from './httpUtil.mjs'
import {
  PayloadTooLargeError,
  buildCacheableEntry,
  buildUpstreamHeaders,
  parseCacheControl,
  readRequestBody,
} from './apiProxyUtil.mjs'

export { PayloadTooLargeError, parseCacheControl }

export function createApiProxy({
  apiOrigin,
  cacheMaxBytes,
  trustProxy,
  trustProxyHops,
  maxBodyBytes = 4 * 1024 * 1024,
  maxUpstreamBytes = 16 * 1024 * 1024,
  bodyReadTimeoutMs = 15_000,
  upstreamTimeoutMs = 20_000,
}) {
  const apiCache = new Map()
  const apiInflight = new Map()
  let apiCacheBytes = 0

  function entryTotalBytes(entry) {
    let total = entry?.body?.length ?? 0
    if (entry?.compressed) {
      for (const buf of Object.values(entry.compressed)) {
        if (buf?.length) total += buf.length
      }
    }
    return total
  }

  function evictIfOverBudget() {
    while (apiCacheBytes > cacheMaxBytes) {
      const oldestKey = apiCache.keys().next().value
      if (oldestKey === undefined) break
      const oldest = apiCache.get(oldestKey)
      apiCacheBytes -= entryTotalBytes(oldest)
      apiCache.delete(oldestKey)
    }
    if (apiCacheBytes < 0) apiCacheBytes = 0
  }

  function rememberApiEntry(key, entry) {
    const previous = apiCache.get(key)
    if (previous) {
      apiCacheBytes -= entryTotalBytes(previous)
      apiCache.delete(key)
    }
    apiCache.set(key, entry)
    apiCacheBytes += entryTotalBytes(entry)
    evictIfOverBudget()
  }

  function touchLru(key, entry) {
    apiCache.delete(key)
    apiCache.set(key, entry)
  }

  function readBody(req) {
    return readRequestBody(req, { maxBodyBytes, bodyReadTimeoutMs })
  }

  async function fetchUpstream(req, body, targetPath, { stripConditional = false } = {}) {
    const response = await fetch(`${apiOrigin}${targetPath}`, {
      method: req.method,
      headers: buildUpstreamHeaders(req, { trustProxy, trustProxyHops, stripConditional }),
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
      redirect: 'manual',
      signal: AbortSignal.timeout(upstreamTimeoutMs),
    })
    const declaredLen = Number(response.headers.get('content-length') || 0)
    if (declaredLen > maxUpstreamBytes) {
      await response.body?.cancel?.().catch(() => {})
      throw new Error('upstream_payload_too_large')
    }
    const payload = Buffer.from(await response.arrayBuffer())
    if (payload.length > maxUpstreamBytes) {
      throw new Error('upstream_payload_too_large')
    }
    return { response, payload }
  }

  async function fetchAndCache(req, body, key, targetPath) {
    try {
      // برای درخواست‌های قابل کش (single-flight)، هدر If-None-Match کلاینت به
      // بک‌اند فوروارد نمی‌شود تا پاسخ 304 خالی به کلاینت‌های هم‌زمان بدون ETag نشت نکند؛
      // تطبیق ETag برای هر کلاینت جداگانه در sendApi انجام می‌شود.
      const { response, payload } = await fetchUpstream(req, body, targetPath, {
        stripConditional: Boolean(key),
      })
      const entry = response.ok ? buildCacheableEntry(response, payload) : null
      if (key && entry) rememberApiEntry(key, entry)
      return { response, payload, entry }
    } catch (error) {
      logLine({ msg: 'api proxy failed', key, error: String(error?.message ?? error) })
      return null
    }
  }

  function singleFlight(key, run) {
    const pending = apiInflight.get(key)
    if (pending) return pending
    const promise = run().finally(() => apiInflight.delete(key))
    apiInflight.set(key, promise)
    return promise
  }

  function upstreamError(res) {
    res.writeHead(502, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ message: 'ارتباط با سرور برقرار نشد', code: 'upstream_unavailable' }))
  }

  function sendApi(req, res, entry, state) {
    const mergedVary = mergeVaryHeader(entry.vary, 'Accept-Encoding')
    if (entry.etag && etagMatches(req.headers['if-none-match'], entry.etag)) {
      const notModHeaders = {
        ...SECURITY_HEADERS,
        ETag: entry.etag,
        'Cache-Control': entry.cacheControl,
        'X-Origin-Cache': state,
        Age: String(Math.max(0, Math.round((Date.now() - entry.storedAt) / 1000))),
        Vary: mergedVary,
      }
      if (entry.robotsTag) notModHeaders['X-Robots-Tag'] = entry.robotsTag
      if (entry.corp) notModHeaders['Cross-Origin-Resource-Policy'] = entry.corp
      res.writeHead(304, notModHeaders)
      res.end()
      return
    }

    const headers = {
      'Content-Type': entry.contentType,
      'Cache-Control': entry.cacheControl,
      'X-Origin-Cache': state,
      Age: String(Math.max(0, Math.round((Date.now() - entry.storedAt) / 1000))),
      Vary: mergedVary,
    }
    if (entry.etag) headers.ETag = entry.etag
    if (entry.robotsTag) headers['X-Robots-Tag'] = entry.robotsTag
    if (entry.corp) headers['Cross-Origin-Resource-Policy'] = entry.corp
    const beforeBytes = entryTotalBytes(entry)
    sendBuffer(req, res, {
      status: entry.status,
      headers,
      body: entry.body,
      compressed: entry.compressed,
      compress: true,
    })
    const addedBytes = entryTotalBytes(entry) - beforeBytes
    if (addedBytes > 0) {
      apiCacheBytes += addedBytes
      evictIfOverBudget()
    }
  }

  function sendPlainApi(req, res, upstream, payload) {
    const notModified =
      upstream.status === 304 ||
      (upstream.status === 200 &&
        (req.method === 'GET' || req.method === 'HEAD') &&
        etagMatches(req.headers['if-none-match'], upstream.headers.get('etag')))
    if (notModified) {
      const headers = {
        ...SECURITY_HEADERS,
        Vary: mergeVaryHeader(upstream.headers.get('vary'), 'Accept-Encoding'),
      }
      for (const [rawName, outName] of [
        ['etag', 'ETag'],
        ['cache-control', 'Cache-Control'],
        ['x-robots-tag', 'X-Robots-Tag'],
        ['cross-origin-resource-policy', 'Cross-Origin-Resource-Policy'],
      ]) {
        const value = upstream.headers.get(rawName)
        if (value) headers[outName] = value
      }
      headers['X-Origin-Cache'] = 'bypass'
      res.writeHead(304, headers).end()
      return
    }

    const headers = {}
    upstream.headers.forEach((value, name) => {
      if (HOP_BY_HOP.has(name) || name === 'content-length' || name === 'content-encoding') return
      if (name === 'set-cookie') return
      headers[name] = value
    })
    const cookies = upstream.headers.getSetCookie?.() ?? []
    if (cookies.length) headers['Set-Cookie'] = cookies
    headers['X-Origin-Cache'] = 'bypass'
    sendBuffer(req, res, {
      status: upstream.status,
      headers,
      body: payload,
      compress: true,
    })
  }

  async function proxyApi(req, res, body, parsed) {
    const method = req.method ?? 'GET'
    const targetPath = `${parsed.pathname}${parsed.search}`
    const key = `${method} ${targetPath}`
    const bypassCache = shouldBypassApiCache(req, parsed.pathname)

    if (method !== 'GET' && method !== 'HEAD') {
      const result = await fetchAndCache(req, body, null, targetPath)
      if (!result) return upstreamError(res)
      return sendPlainApi(req, res, result.response, result.payload)
    }

    if (bypassCache) {
      const result = await fetchAndCache(req, body, null, targetPath)
      if (!result) return upstreamError(res)
      return sendPlainApi(req, res, result.response, result.payload)
    }

    const cached = apiCache.get(key)
    if (cached) {
      touchLru(key, cached)
      if (Date.now() < cached.freshUntil) return sendApi(req, res, cached, 'hit')
      if (Date.now() < cached.staleUntil) {
        void singleFlight(`revalidate ${key}`, () => fetchAndCache(req, undefined, key, targetPath))
        return sendApi(req, res, cached, 'stale')
      }
    }

    const result = await singleFlight(key, () => fetchAndCache(req, body, key, targetPath))
    if (!result) return upstreamError(res)
    if (result.entry) return sendApi(req, res, result.entry, 'miss')
    return sendPlainApi(req, res, result.response, result.payload)
  }

  return { readBody, proxyApi }
}
