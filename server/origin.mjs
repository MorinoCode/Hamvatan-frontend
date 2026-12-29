#!/usr/bin/env node
/**
 * سرور تولید سایت (origin) — بدون هیچ وابستگی بیرونی.
 *
 * اجرا:
 *   npm run build          # باندل کلاینت + باندل SSR
 *   PORT=8080 API_ORIGIN=http://127.0.0.1:3000 npm start
 */
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  parseOriginTrustProxy,
  parseTrustProxyHops,
  resolveForwardedClientIp,
} from './forwardedIp.mjs'
import { createIpRateLimiter, isSafeOriginFormUrl } from './proxyGuard.mjs'
import { normalizeSiteOrigin } from './siteOrigin.mjs'
import { SITEMAP_FILES } from './sitemap.mjs'
import { SECURITY_HEADERS, logLine, redactLogUrl, wantsHtml } from './httpUtil.mjs'
import { createStaticHandler } from './staticFiles.mjs'
import { createSsrEngine } from './ssrEngine.mjs'
import { createSeoFeedHandlers } from './seoFeeds.mjs'
import { PayloadTooLargeError, createApiProxy } from './apiProxy.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(here, '..')
const distDir = path.join(frontendDir, 'dist')
const ssrEntryPath = path.join(frontendDir, 'dist-ssr', 'entry-server.js')

const PORT = Number(process.env.PORT ?? 8080)
const HOST = process.env.HOST ?? '0.0.0.0'
const API_ORIGIN = (process.env.API_ORIGIN ?? 'http://127.0.0.1:3000').replace(/\/+$/, '')
const CACHE_MAX_BYTES = Number(process.env.CACHE_MAX_BYTES ?? 96 * 1024 * 1024)
const HTML_FRESH_MS = Number(process.env.HTML_FRESH_MS ?? 30_000)
const HTML_STALE_MS = Number(process.env.HTML_STALE_MS ?? 300_000)
const HTML_CACHE_MAX_ENTRIES = Number(process.env.HTML_CACHE_MAX_ENTRIES ?? 2000)
const MAX_CONCURRENT_SSR = Math.max(1, Number(process.env.MAX_CONCURRENT_SSR ?? 32))
const ORIGIN_RATE_LIMIT_MAX = Number(process.env.ORIGIN_RATE_LIMIT_MAX ?? 300)
const ORIGIN_RATE_LIMIT_WINDOW_MS = Number(process.env.ORIGIN_RATE_LIMIT_WINDOW_MS ?? 60_000)
const SITE_ORIGIN = normalizeSiteOrigin(process.env.SITE_ORIGIN)
const SITEMAP_TTL_MS = Number(process.env.SITEMAP_TTL_MS ?? 600_000)
const SITEMAP_STALE_MS = Number(process.env.SITEMAP_STALE_MS ?? 24 * 60 * 60 * 1000)
const SITEMAP_TIMEOUT_MS = Number(process.env.SITEMAP_TIMEOUT_MS ?? 8_000)
const FEED_PATH = '/feed.xml'
const FEED_LIMIT = Number(process.env.FEED_LIMIT ?? 50)
const FEED_TTL_MS = Number(process.env.FEED_TTL_MS ?? 300_000)
const FEED_STALE_MS = Number(process.env.FEED_STALE_MS ?? 3_600_000)
const ORIGIN_TRUST_PROXY = parseOriginTrustProxy(process.env.TRUST_PROXY)
const ORIGIN_TRUST_PROXY_HOPS = parseTrustProxyHops(process.env.TRUST_PROXY_HOPS)

const checkOriginRateLimit = createIpRateLimiter({
  max: ORIGIN_RATE_LIMIT_MAX,
  windowMs: ORIGIN_RATE_LIMIT_WINDOW_MS,
})

const { serveStatic } = createStaticHandler({ distDir })
const ssr = createSsrEngine({
  distDir,
  ssrEntryPath,
  apiOrigin: API_ORIGIN,
  siteOrigin: SITE_ORIGIN,
  htmlFreshMs: HTML_FRESH_MS,
  htmlStaleMs: HTML_STALE_MS,
  htmlCacheMaxEntries: HTML_CACHE_MAX_ENTRIES,
  maxConcurrentSsr: MAX_CONCURRENT_SSR,
  trustProxy: ORIGIN_TRUST_PROXY,
})
const { serveRobots, serveSitemap, serveFeed } = createSeoFeedHandlers({
  apiOrigin: API_ORIGIN,
  siteOrigin: SITE_ORIGIN,
  port: PORT,
  trustProxy: ORIGIN_TRUST_PROXY,
  sitemapTtlMs: SITEMAP_TTL_MS,
  sitemapStaleMs: SITEMAP_STALE_MS,
  sitemapTimeoutMs: SITEMAP_TIMEOUT_MS,
  feedLimit: FEED_LIMIT,
  feedTtlMs: FEED_TTL_MS,
  feedStaleMs: FEED_STALE_MS,
})
const { readBody, proxyApi } = createApiProxy({
  apiOrigin: API_ORIGIN,
  cacheMaxBytes: CACHE_MAX_BYTES,
  trustProxy: ORIGIN_TRUST_PROXY,
  trustProxyHops: ORIGIN_TRUST_PROXY_HOPS,
})

await ssr.init()

const server = http.createServer(async (req, res) => {
  const startedAt = Date.now()
  const rawUrl = req.url ?? '/'
  if (!isSafeOriginFormUrl(rawUrl)) {
    res.writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }).end('bad request')
    return
  }
  let parsed
  try {
    parsed = new URL(rawUrl, 'http://localhost')
  } catch {
    res.writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }).end('bad request')
    return
  }
  const pathname = parsed.pathname
  let renderMode = null

  if (!pathname.startsWith('/assets/')) {
    const clientIp =
      resolveForwardedClientIp({
        peer: req.socket?.remoteAddress,
        forwardedFor: req.headers['x-forwarded-for'],
        trustConfig: ORIGIN_TRUST_PROXY,
        hops: ORIGIN_TRUST_PROXY_HOPS,
      }) ?? req.socket?.remoteAddress
    const rate = checkOriginRateLimit(clientIp)
    if (!rate.allowed) {
      res
        .writeHead(429, {
          ...SECURITY_HEADERS,
          'Content-Type': 'text/plain; charset=utf-8',
          'Retry-After': String(rate.retryAfterSec),
        })
        .end('too many requests')
      return
    }
  }

  try {
    if (pathname.startsWith('/api/') || pathname === '/api') {
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req)
      renderMode = 'api'
      await proxyApi(req, res, body, parsed)
    } else if (req.method === 'GET' || req.method === 'HEAD') {
      if (pathname === '/robots.txt') {
        renderMode = serveRobots(req, res)
      } else if (pathname === '/sitemap.xml') {
        renderMode = await serveSitemap(req, res, 'index')
      } else if (pathname.startsWith('/sitemaps/') && pathname.endsWith('.xml')) {
        const name = pathname.slice('/sitemaps/'.length, -'.xml'.length)
        if (SITEMAP_FILES.includes(name)) {
          renderMode = await serveSitemap(req, res, name)
        } else {
          res
            .writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
            .end('sitemap not found')
          renderMode = 'sitemap-404'
        }
      } else if (pathname === FEED_PATH) {
        renderMode = await serveFeed(req, res)
      } else if (pathname.startsWith('/assets/') || path.extname(pathname)) {
        const served = await serveStatic(req, res, pathname)
        if (!served) {
          if (ssr.redirectTrailingSlash(req, res, pathname, parsed.search)) renderMode = 'redirect-slash'
          else if (wantsHtml(req)) renderMode = await ssr.servePage(req, res, pathname, parsed.search)
          else ssr.serveSpaShell(req, res, pathname)
        }
      } else if (ssr.redirectTrailingSlash(req, res, pathname, parsed.search)) {
        renderMode = 'redirect-slash'
      } else if (wantsHtml(req)) {
        renderMode = await ssr.servePage(req, res, pathname, parsed.search)
      } else {
        ssr.serveSpaShell(req, res, pathname)
      }
    } else {
      res
        .writeHead(405, {
          ...SECURITY_HEADERS,
          Allow: 'GET, HEAD',
          'Content-Type': 'text/plain; charset=utf-8',
        })
        .end('method not allowed')
      renderMode = 'method-405'
    }
  } catch (error) {
    const status = error instanceof PayloadTooLargeError ? 413 : 500
    logLine({ msg: 'request failed', url: redactLogUrl(req.url), error: String(error?.message ?? error) })
    if (!res.headersSent) {
      res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(status === 413 ? 'payload too large' : 'internal server error')
    }
  } finally {
    logLine({
      method: req.method,
      url: redactLogUrl(req.url),
      status: res.statusCode,
      ms: Date.now() - startedAt,
      mode: renderMode,
    })
  }
})

server.headersTimeout = 10_000
server.requestTimeout = 30_000
server.keepAliveTimeout = 5_000
server.maxHeadersCount = 100

server.listen(PORT, HOST, () => {
  logLine({
    msg: 'origin listening',
    url: `http://${HOST}:${PORT}`,
    apiOrigin: API_ORIGIN,
    ssr: ssr.hasSsr(),
    siteOrigin: SITE_ORIGIN || 'derived from request headers (www→apex, https)',
    sitemapTtlMs: SITEMAP_TTL_MS,
    cacheMaxBytes: CACHE_MAX_BYTES,
  })
  if (ssr.hasSsr()) {
    const warmOrigin = SITE_ORIGIN || `http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}`
    void ssr.renderFresh('/', warmOrigin)
  }
})

let shuttingDown = false
function gracefulShutdown(reason, exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  logLine({ msg: 'shutting down', reason })
  // بستن اتصالات keep-alive بیکار (مثل pool nginx) تا server.close() معلق نماند.
  server.closeIdleConnections?.()
  const forceTimer = setTimeout(() => {
    logLine({ msg: 'forced shutdown after timeout', reason })
    server.closeAllConnections?.()
    process.exit(exitCode || 1)
  }, 10_000)
  forceTimer.unref?.()
  server.close(() => {
    clearTimeout(forceTimer)
    process.exit(exitCode)
  })
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => gracefulShutdown(signal, 0))
}
process.on('unhandledRejection', (reason) => {
  logLine({ msg: 'unhandled rejection', error: String(reason?.message ?? reason) })
  gracefulShutdown('unhandledRejection', 1)
})
process.on('uncaughtException', (error) => {
  logLine({ msg: 'uncaught exception', error: String(error?.message ?? error) })
  gracefulShutdown('uncaughtException', 1)
})
