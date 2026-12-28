/**
 * هندلرهای `robots.txt`، نقشهٔ سایت (`/sitemap.xml` و `/sitemaps/*.xml`) و فید Atom (`/feed.xml`)
 * با کش محدود در حافظه، dedupe درخواست هم‌زمان و stale-while-revalidate.
 */
import { isTrustedProxyPeer } from './forwardedIp.mjs'
import { siteOriginFor } from './siteOrigin.mjs'
import { renderAtomFeed } from './feed.mjs'
import {
  LIST_PAGE_SECTIONS,
  SITEMAP_FILES,
  SITEMAP_SECTIONS,
  renderSitemapIndex,
  renderUrlset,
  robotsTxt,
  sectionEntries,
  sectionLatest,
  staticEntries,
} from './sitemap.mjs'
import {
  SECURITY_HEADERS,
  bodyEtag,
  etagMatches,
  logLine,
  rememberBounded,
  sendBuffer,
} from './httpUtil.mjs'

const SITEMAP_CACHE_CONTROL = 'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
const FEED_CACHE_CONTROL = 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600'
const FEED_SUBTITLE =
  'اخبار روز سوئد به فارسی، آگهی‌های کاریابی و آگهی‌های متفرقه برای ایرانیان سوئد.'
const MAX_AUX_CACHE_ENTRIES = 64

function latestIso(values) {
  let best = null
  let bestTime = -Infinity
  for (const value of values) {
    if (!value) continue
    const ms = Date.parse(value)
    if (Number.isFinite(ms) && ms > bestTime) {
      bestTime = ms
      best = value
    }
  }
  return best
}

export function createSeoFeedHandlers({
  apiOrigin,
  siteOrigin,
  port,
  trustProxy,
  sitemapTtlMs,
  sitemapStaleMs,
  sitemapTimeoutMs,
  feedLimit,
  feedTtlMs,
  feedStaleMs = 3_600_000,
}) {
  const sitemapCache = new Map() // `${base}|${name}` -> { body, etag, at }
  const sitemapInflight = new Map()
  const feedCache = new Map() // base -> { body, etag, at }
  const feedInflight = new Map()

  function requestBase(req) {
    const trustForwarded = isTrustedProxyPeer(req.socket?.remoteAddress, trustProxy)
    return siteOriginFor(siteOrigin, req.headers, `http://localhost:${port}`, { trustForwarded })
  }

  async function fetchSectionEntries(base, kind) {
    const response = await fetch(`${apiOrigin}/api/sitemap/${kind}`, {
      headers: { accept: 'application/json', 'accept-encoding': 'identity' },
      signal: AbortSignal.timeout(sitemapTimeoutMs),
    })
    if (!response.ok) throw new Error(`sitemap api ${kind}: ${response.status}`)
    const payload = await response.json()
    if (!payload || !Array.isArray(payload.items)) {
      throw new Error(`sitemap api ${kind}: پاسخ نامعتبر`)
    }
    return sectionEntries(base, kind, payload.items)
  }

  async function fetchSectionLatest(base, kind) {
    try {
      return sectionLatest(await fetchSectionEntries(base, kind))
    } catch (error) {
      logLine({ msg: 'sitemap latest failed', kind, error: String(error?.message ?? error) })
      return null
    }
  }

  async function sectionLastmodsFor(base, sections) {
    const values = await Promise.all(sections.map((kind) => fetchSectionLatest(base, kind)))
    const lastmods = {}
    sections.forEach((kind, index) => {
      if (values[index]) lastmods[kind] = values[index]
    })
    return lastmods
  }

  async function buildSitemap(base, name) {
    let body
    if (name === 'index') {
      const sectionLastmods = await sectionLastmodsFor(base, SITEMAP_SECTIONS)
      const pagesLatest = latestIso(LIST_PAGE_SECTIONS.map((kind) => sectionLastmods[kind]))
      body = renderSitemapIndex(
        SITEMAP_FILES.map((file) => ({
          loc: `${base}/sitemaps/${file}.xml`,
          lastmod: file === 'pages' ? pagesLatest : sectionLastmods[file],
        })),
      )
    } else if (name === 'pages') {
      body = renderUrlset(staticEntries(base, await sectionLastmodsFor(base, LIST_PAGE_SECTIONS)))
    } else if (SITEMAP_SECTIONS.includes(name)) {
      body = renderUrlset(await fetchSectionEntries(base, name))
    } else {
      throw new Error(`فایل نقشهٔ سایت ناشناخته است: ${name}`)
    }

    const record = { body, etag: bodyEtag(body), at: Date.now() }
    rememberBounded(sitemapCache, `${base}|${name}`, record, MAX_AUX_CACHE_ENTRIES)
    return record
  }

  function refreshSitemap(base, name) {
    const key = `${base}|${name}`
    const pending = sitemapInflight.get(key)
    if (pending) return pending

    const promise = buildSitemap(base, name)
      .catch((error) => {
        logLine({ msg: 'sitemap build failed', name, error: String(error?.message ?? error) })
        throw error
      })
      .finally(() => sitemapInflight.delete(key))
    sitemapInflight.set(key, promise)
    return promise
  }

  async function getSitemap(base, name) {
    const key = `${base}|${name}`
    const cached = sitemapCache.get(key)
    const age = cached ? Date.now() - cached.at : Infinity

    if (cached && age < sitemapTtlMs) return cached

    if (cached && age < sitemapTtlMs + sitemapStaleMs) {
      void refreshSitemap(base, name).catch(() => {})
      return cached
    }

    try {
      return await refreshSitemap(base, name)
    } catch (error) {
      if (cached) return cached
      throw error
    }
  }

  function sendSitemap(req, res, record) {
    if (etagMatches(req.headers['if-none-match'], record.etag)) {
      res
        .writeHead(304, {
          ...SECURITY_HEADERS,
          ETag: record.etag,
          'Cache-Control': SITEMAP_CACHE_CONTROL,
          Vary: 'Accept-Encoding',
        })
        .end()
      return
    }

    sendBuffer(req, res, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': SITEMAP_CACHE_CONTROL,
      },
      body: Buffer.from(record.body, 'utf8'),
      etag: record.etag,
    })
  }

  async function serveSitemap(req, res, name) {
    try {
      sendSitemap(req, res, await getSitemap(requestBase(req), name))
      return 'sitemap'
    } catch {
      res
        .writeHead(503, {
          ...SECURITY_HEADERS,
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'Retry-After': '60',
        })
        .end('sitemap temporarily unavailable')
      return 'sitemap-error'
    }
  }

  async function buildFeed(base) {
    const response = await fetch(`${apiOrigin}/api/news?limit=${feedLimit}`, {
      headers: { accept: 'application/json', 'accept-encoding': 'identity' },
      signal: AbortSignal.timeout(sitemapTimeoutMs),
    })
    if (!response.ok) throw new Error(`feed api: ${response.status}`)
    const payload = await response.json()
    if (!payload || !Array.isArray(payload.items)) throw new Error('feed api: پاسخ نامعتبر')

    const body = renderAtomFeed({
      origin: base,
      items: payload.items,
      limit: feedLimit,
      title: 'Hamvatan.se — اخبار سوئد به فارسی',
      subtitle: FEED_SUBTITLE,
    })
    const record = { body, etag: bodyEtag(body), at: Date.now() }
    rememberBounded(feedCache, base, record, MAX_AUX_CACHE_ENTRIES)
    return record
  }

  function refreshFeed(base) {
    const pending = feedInflight.get(base)
    if (pending) return pending

    const promise = buildFeed(base)
      .catch((error) => {
        logLine({ msg: 'feed build failed', error: String(error?.message ?? error) })
        throw error
      })
      .finally(() => feedInflight.delete(base))
    feedInflight.set(base, promise)
    return promise
  }

  async function getFeed(base) {
    const cached = feedCache.get(base)
    const age = cached ? Date.now() - cached.at : Infinity

    if (cached && age < feedTtlMs) return cached

    // stale-while-revalidate: نسخهٔ کهنه فوراً سرو می‌شود و تازه‌سازی در پس‌زمینه می‌رود.
    if (cached && age < feedTtlMs + feedStaleMs) {
      void refreshFeed(base).catch(() => {})
      return cached
    }

    try {
      return await refreshFeed(base)
    } catch (error) {
      if (cached) {
        // جلوگیری از هجوم مداوم به بک‌اند خراب هنگام سرو نسخهٔ کهنه
        rememberBounded(feedCache, base, { ...cached, at: Date.now() - feedTtlMs + 30_000 }, MAX_AUX_CACHE_ENTRIES)
        return cached
      }
      throw error
    }
  }

  async function serveFeed(req, res) {
    let record
    try {
      record = await getFeed(requestBase(req))
    } catch {
      res
        .writeHead(503, {
          ...SECURITY_HEADERS,
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'Retry-After': '60',
        })
        .end('feed temporarily unavailable')
      return 'feed-503'
    }

    if (etagMatches(req.headers['if-none-match'], record.etag)) {
      res
        .writeHead(304, {
          ...SECURITY_HEADERS,
          ETag: record.etag,
          'Cache-Control': FEED_CACHE_CONTROL,
          Vary: 'Accept-Encoding',
        })
        .end()
      return 'feed-304'
    }

    sendBuffer(req, res, {
      headers: {
        'Content-Type': 'application/atom+xml; charset=utf-8',
        'Cache-Control': FEED_CACHE_CONTROL,
      },
      body: Buffer.from(record.body, 'utf8'),
      etag: record.etag,
    })
    return 'feed'
  }

  function serveRobots(req, res) {
    const body = Buffer.from(robotsTxt(requestBase(req)), 'utf8')
    const etag = bodyEtag(body)
    if (etagMatches(req.headers['if-none-match'], etag)) {
      res
        .writeHead(304, { ...SECURITY_HEADERS, ETag: etag, 'Cache-Control': 'public, max-age=3600' })
        .end()
      return 'robots'
    }
    sendBuffer(req, res, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
      body,
      etag,
    })
    return 'robots'
  }

  return { serveRobots, serveSitemap, serveFeed }
}
