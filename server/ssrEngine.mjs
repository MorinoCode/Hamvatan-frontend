/**
 * موتور رندر سمت سرور (SSR)، کش مشترک HTML با stale-while-revalidate و
 * مدیریت ریدایرکت‌ها (۳۰۱/۳۰۲) و خطاهای ۴۰۴/۴۱۰.
 */
import { pathToFileURL } from 'node:url'
import { escapeHtml, headTagsHtml } from './head.mjs'
import { isTrustedProxyPeer } from './forwardedIp.mjs'
import {
  canonicalizeSsrCacheUrl,
  isPrivateSsrPath,
  safeJsonForScript,
} from './proxyGuard.mjs'
import { siteOriginFor } from './siteOrigin.mjs'
import { logLine, redactLogUrl, sendBuffer } from './httpUtil.mjs'
import { createSsrAssetLoader } from './ssrAssets.mjs'

function isSafeRedirectPath(target) {
  return typeof target === 'string' && /^\/(?!\/)[^\r\n\0]*$/.test(target)
}

export function createSsrEngine({
  distDir,
  ssrEntryPath,
  apiOrigin,
  siteOrigin,
  htmlFreshMs,
  htmlStaleMs,
  htmlCacheMaxEntries,
  maxConcurrentSsr,
  trustProxy,
}) {
  const assets = createSsrAssetLoader({ distDir })
  let ssrRender = null

  const htmlCache = new Map() // key -> { result, at }
  const renderInflight = new Map()
  let activeSsrRenders = 0

  async function loadSsr() {
    const hasManifest = await assets.loadManifest()
    try {
      const module = await import(pathToFileURL(ssrEntryPath).href)
      if (typeof module.render !== 'function') throw new Error('render() صادر نشده است')
      ssrRender = module.render
      logLine({ msg: 'ssr bundle loaded', entry: ssrEntryPath, manifest: hasManifest })
    } catch (error) {
      ssrRender = null
      logLine({ msg: 'ssr unavailable; serving SPA shell', error: String(error?.message ?? error) })
    }
  }

  function htmlCacheKey(url, origin) {
    const qIndex = url.indexOf('?')
    const pathname = qIndex >= 0 ? url.slice(0, qIndex) : url
    const search = qIndex >= 0 ? url.slice(qIndex) : ''
    return `${origin ?? ''}|${canonicalizeSsrCacheUrl(pathname, search)}`
  }

  function rememberHtml(key, result) {
    htmlCache.delete(key)
    htmlCache.set(key, { result, at: Date.now() })
    while (htmlCache.size > htmlCacheMaxEntries) {
      htmlCache.delete(htmlCache.keys().next().value)
    }
  }

  async function renderFresh(url, origin) {
    if (!ssrRender) return null
    const key = htmlCacheKey(url, origin)
    const pending = renderInflight.get(key)
    if (pending) return pending

    if (activeSsrRenders >= maxConcurrentSsr) {
      logLine({ msg: 'ssr concurrency limit reached; falling back to shell', active: activeSsrRenders })
      return null
    }

    activeSsrRenders += 1
    const promise = (async () => {
      try {
        const result = await ssrRender(url, `${apiOrigin}/api`, origin ?? '')
        const status = result?.status ?? 200
        const privatePage = isPrivateSsrPath(url)
        if (status === 200 && !result?.redirect && !privatePage) {
          rememberHtml(key, result)
          return { ...result, cache: 'miss' }
        }
        htmlCache.delete(key)
        return { ...result, cache: 'bypass' }
      } catch (error) {
        logLine({
          msg: 'ssr render failed; falling back to shell',
          url: redactLogUrl(url),
          error: String(error?.message ?? error),
        })
        return null
      } finally {
        activeSsrRenders = Math.max(0, activeSsrRenders - 1)
        renderInflight.delete(key)
      }
    })()

    renderInflight.set(key, promise)
    return promise
  }

  async function renderCached(url, origin) {
    if (!ssrRender) return null
    if (isPrivateSsrPath(url)) return renderFresh(url, origin)
    const cached = htmlCache.get(htmlCacheKey(url, origin))
    const age = cached ? Date.now() - cached.at : Infinity

    if (cached && age < htmlFreshMs) return { ...cached.result, cache: 'hit' }

    if (cached && age < htmlFreshMs + htmlStaleMs) {
      void renderFresh(url, origin)
      return { ...cached.result, cache: 'stale' }
    }

    return renderFresh(url, origin)
  }

  function buildDocument(result, requestOrigin, url) {
    const title = escapeHtml(result.meta.title)
    const description = escapeHtml(result.meta.description)
    const head = headTagsHtml(result, { origin: requestOrigin ?? '', url })
    const routeCss = assets.routeStylesHtml(result.pageFile)

    return assets
      .getSsrTemplate()
      .replace(
        /<html\b[^>]*>/,
        () =>
          `<html lang="${result.locale === 'sv' ? 'sv' : 'fa'}" dir="${result.locale === 'sv' ? 'ltr' : 'rtl'}">`,
      )
      .replace('<!--ssr-head-->', () => head)
      .replace('</head>', () => `${routeCss}  </head>`)
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title} | Hamvatan.se</title>`)
      .replace(/<meta\s+name="description"[\s\S]*?\/>/, () => `<meta name="description" content="${description}" />`)
      .replace(
        '<div id="root"></div>',
        () =>
          `<div id="root">${result.html}</div>\n    <script id="__RQ_STATE__" type="application/json">${safeJsonForScript(result.state)}</script>`,
      )
  }

  function redirectTrailingSlash(req, res, pathname, search) {
    if (pathname === '/' || !pathname.endsWith('/')) return false
    const normalized = pathname.replace(/\/+$/, '').replace(/^\/{2,}/, '/') || '/'
    if (normalized === pathname) return false
    const target = `${normalized}${search}`
    const privatePage = isPrivateSsrPath(pathname)
    sendBuffer(req, res, {
      status: 301,
      headers: {
        Location: siteOrigin ? `${siteOrigin}${target}` : target,
        ...(privatePage ? { 'Referrer-Policy': 'no-referrer' } : {}),
        'Cache-Control': privatePage ? 'private, no-store' : 'public, max-age=300',
      },
      body: Buffer.alloc(0),
      compress: false,
    })
    return true
  }

  function serveSpaShell(req, res, pathname = '') {
    const privatePage = pathname ? isPrivateSsrPath(pathname) : false
    sendBuffer(req, res, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Language': 'fa',
        ...(privatePage ? { 'Referrer-Policy': 'no-referrer' } : {}),
        'Cache-Control': privatePage ? 'private, no-store' : 'no-cache',
      },
      body: assets.getTemplateBuffer(),
      compress: true,
    })
  }

  async function servePage(req, res, pathname, search) {
    const url = pathname + search
    const privatePage = isPrivateSsrPath(url)
    const trustForwarded = isTrustedProxyPeer(req.socket?.remoteAddress, trustProxy)
    const origin = siteOriginFor(siteOrigin, req.headers, '', { trustForwarded }) || null
    const result = await renderCached(url, origin)

    if (!result) {
      serveSpaShell(req, res, pathname)
      return 'spa'
    }

    if (result.redirect && isSafeRedirectPath(result.redirect)) {
      sendBuffer(req, res, {
        status: result.redirectStatus === 301 ? 301 : 302,
        headers: {
          Location: siteOrigin ? `${siteOrigin}${result.redirect}` : result.redirect,
          ...(privatePage ? { 'Referrer-Policy': 'no-referrer' } : {}),
          'Cache-Control': privatePage ? 'private, no-store' : 'public, max-age=300',
        },
        body: Buffer.alloc(0),
        compress: false,
      })
      return 'ssr-redirect'
    }

    const document = buildDocument(result, origin, url)
    const body = Buffer.from(document, 'utf8')
    const status = result.status ?? 200

    const cacheControl = privatePage
      ? 'private, no-store'
      : status >= 500
        ? 'no-store'
        : status !== 200
          ? 'public, max-age=0, must-revalidate'
          : `public, max-age=0, s-maxage=${Math.round(htmlFreshMs / 1000)}, stale-while-revalidate=${Math.round(htmlStaleMs / 1000)}`

    sendBuffer(req, res, {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Language': result.locale === 'sv' ? 'sv' : 'fa',
        ...(privatePage ? { 'Referrer-Policy': 'no-referrer' } : {}),
        'Cache-Control': cacheControl,
        'X-Render': `ssr-${result.cache}${status === 200 ? '' : `-${status}`}`,
        'X-Render-Ms': String(result.renderMs ?? 0),
      },
      body,
      compress: true,
    })
    return `ssr-${result.cache}${status === 200 ? '' : `-${status}`}`
  }

  return {
    init: async () => {
      await assets.loadTemplate()
      await loadSsr()
    },
    hasSsr: () => Boolean(ssrRender),
    renderFresh,
    redirectTrailingSlash,
    servePage,
    serveSpaShell,
  }
}
