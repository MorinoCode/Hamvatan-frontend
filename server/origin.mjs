#!/usr/bin/env node
/**
 * سرور تولید سایت (origin) — بدون هیچ وابستگی بیرونی.
 *
 * چرا این فایل وجود دارد: سایت یک SPA بود؛ HTML خالی می‌آمد و هر ۱۰۰ هزار
 * کاربر باید اول JS را دانلود می‌کرد و بعد ۳ تا ۷ درخواست API می‌زد. هدرهای
 * `Cache-Control` بک‌اند هم بدون یک کش مشترک فقط کش مرورگر بودند.
 *
 * این سرور سه کار می‌کند:
 *   ۱) رندر سمت سرور (SSR): HTML هر مسیر با دادهٔ واقعی API ساخته و hydrate
 *      می‌شود؛ پس LCP و SEO وابسته به اجرای JS نیست.
 *   ۲) کش مشترک HTML با stale-while-revalidate؛ یک رندر برای همهٔ کاربران.
 *   ۳) کش مشترک `/api` که همان `Cache-Control` بک‌اند را رعایت می‌کند،
 *      درخواست‌های هم‌زمان را یکی می‌کند و پاسخ را gzip/brotli می‌فرستد.
 *      (اگر بعداً CDN اضافه شود، هدرهای s-maxage همین‌جا آماده است.)
 *
 * اجرا:
 *   npm run build          # باندل کلاینت + باندل SSR
 *   PORT=8080 API_ORIGIN=http://127.0.0.1:3000 npm start
 *
 * متغیرهای محیطی:
 *   PORT (۸۰۸۰)                پورت عمومی
 *   HOST (0.0.0.0)             آدرس bind
 *   API_ORIGIN (http://127.0.0.1:3000)
 *   CACHE_MAX_BYTES (96MiB)     سقف حافظهٔ کش API
 *   HTML_FRESH_MS (30000)      عمر تازهٔ HTML پیش از revalidate
 *   HTML_STALE_MS (300000)     پنجرهٔ سرو نسخهٔ کهنه هنگام revalidate
 *   SITE_ORIGIN               مبدأ عمومی سایت برای canonical/sitemap/robots/feed
 *                             (پیش‌فرض: هدر درخواست، نرمال‌شده: www حذف و https)
 *   SITEMAP_TTL_MS (600000)    عمر تازهٔ نقشهٔ سایت
 *   SITEMAP_STALE_MS (86400000) پنجرهٔ سرو نسخهٔ کهنهٔ نقشهٔ سایت
 *   SITEMAP_TIMEOUT_MS (8000)  سقف انتظار برای دادهٔ نقشهٔ سایت
 */
import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib'
import { escapeHtml, headTagsHtml } from './head.mjs'
import { normalizeSiteOrigin, siteOriginFor } from './siteOrigin.mjs'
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
const COMPRESS_MIN_BYTES = 1024
// هر URL یکتا (حتی ۴۰۴ با query تصادفی) یک ورودی کش HTML می‌سازد؛ بدون سقف،
// خزندهٔ بدخواه حافظهٔ فرایند را پر می‌کرد. قدیمی‌ترین ورودی بیرون می‌رود.
const HTML_CACHE_MAX_ENTRIES = Number(process.env.HTML_CACHE_MAX_ENTRIES ?? 2000)
// برای نقشهٔ سایت/robots/canonical باید نشانی مطلق و **یکی** باشد. در تولید
// SITE_ORIGIN را صریح بدهید؛ اگر ندهید، مبدأ از درخواست ساخته می‌شود ولی
// نرمال‌شده (www حذف، https) تا www/بدون-www دو نسخهٔ سایت نشوند.
const SITE_ORIGIN = normalizeSiteOrigin(process.env.SITE_ORIGIN)
const SITEMAP_TTL_MS = Number(process.env.SITEMAP_TTL_MS ?? 600_000)
const SITEMAP_STALE_MS = Number(process.env.SITEMAP_STALE_MS ?? 24 * 60 * 60 * 1000)
const SITEMAP_TIMEOUT_MS = Number(process.env.SITEMAP_TIMEOUT_MS ?? 8_000)
const SITEMAP_CACHE_CONTROL = 'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'

const MIME_TYPES = {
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

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
}

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'te',
  'trailer',
  'upgrade',
  'proxy-authenticate',
  'proxy-authorization',
])

// ---------------------------------------------------------------------------
// ابزارهای عمومی
// ---------------------------------------------------------------------------

function logLine(fields) {
  console.log(JSON.stringify({ time: new Date().toISOString(), ...fields }))
}


/** JSON داخل <script> نباید بتواند تگ ببندد. */
function safeJson(value) {
  return value.replaceAll('<', '\\u003c')
}

function preferredEncoding(req) {
  if (req.method === 'HEAD') return null
  const header = String(req.headers['accept-encoding'] ?? '')
  if (/\bbr\b/.test(header)) return 'br'
  if (/\bgzip\b/.test(header)) return 'gzip'
  return null
}

const TOKEN_URL_REDACT = /(\/(?:alerts|ad-reports|status\/(?:job|classified)|advertise\/status|post-ad\/status\/(?:job|classified))\/)([^/?#\s]+)/gi
const QUERY_TOKEN_REDACT = /([?&](?:token|secret|code)=)([^&#\s]+)/gi

function redactLogUrl(url) {
  return String(url ?? '')
    .replace(TOKEN_URL_REDACT, '$1[redacted]')
    .replace(QUERY_TOKEN_REDACT, '$1[redacted]')
}

function compressBuffer(buffer, encoding) {
  if (encoding === 'br') {
    return brotliCompressSync(buffer, {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 },
    })
  }
  return gzipSync(buffer, { level: 6 })
}

// ---------------------------------------------------------------------------
// فایل‌های ساخته‌شده: کش حافظه + ETag + فشرده‌سازی
// ---------------------------------------------------------------------------

const fileCache = new Map() // مسیر -> { body, type, etag }

async function loadFile(filePath) {
  const cached = fileCache.get(filePath)
  if (cached) return cached

  const info = await stat(filePath)
  if (!info.isFile()) throw new Error('not a file')
  const body = await readFile(filePath)
  const record = {
    body,
    type: MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
    etag: `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`,
  }
  fileCache.set(filePath, record)
  return record
}

function isCompressible(contentType) {
  const type = String(contentType ?? '').toLowerCase()
  return (
    type.startsWith('text/') ||
    type.includes('json') ||
    type.includes('javascript') ||
    type.includes('xml') ||
    type.includes('svg')
  )
}

function sendBuffer(req, res, { status = 200, headers = {}, body, etag, compress = true, compressed = null }) {
  const allowed = req.method !== 'HEAD' && compress && isCompressible(headers['Content-Type'])
  const encoding = allowed && body.length >= COMPRESS_MIN_BYTES ? preferredEncoding(req) : null
  let payload = body
  if (encoding) {
    if (compressed && compressed[encoding]) {
      payload = compressed[encoding]
    } else {
      payload = compressBuffer(body, encoding)
      if (compressed) compressed[encoding] = payload
    }
  }

  const outgoing = { ...SECURITY_HEADERS, ...headers }
  if (etag) outgoing.ETag = etag
  if (compress) outgoing.Vary = 'Accept-Encoding'
  if (encoding) outgoing['Content-Encoding'] = encoding
  outgoing['Content-Length'] = String(encoding ? payload.length : body.length)

  res.writeHead(status, outgoing)
  if (req.method === 'HEAD') res.end()
  else res.end(payload)
}

function parseByteRange(rangeHeader, totalLength) {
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

  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= totalLength || start > end) {
    return null
  }
  return { start, end }
}

async function serveStatic(req, res, pathname) {
  let relative
  try {
    relative = decodeURIComponent(pathname).replace(/^\/+/, '')
  } catch {
    // `%zz` بدشکل خطای کلاینت است، نه ۵۰۰ سرور.
    res
      .writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
      .end('bad request')
    return true
  }
  const filePath = path.resolve(distDir, relative)
  if (!filePath.startsWith(distDir + path.sep) && filePath !== distDir) {
    res.writeHead(403, SECURITY_HEADERS).end('forbidden')
    return true
  }
  if (relative.split(/[\\/]/).some((segment) => segment.startsWith('.'))) {
    return false
  }

  let record
  try {
    record = await loadFile(filePath)
  } catch {
    // فایل هش‌دار ناموجود هرگز نباید HTML صفحه را با کد ۲۰۰ برگرداند (مرورگر
    // آن را به عنوان JS کش می‌کرد).
    if (pathname.startsWith('/assets/')) {
      res
        .writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
        .end('asset not found')
      return true
    }
    return false
  }

  const cacheControl = cacheControlFor(pathname)
  const supportsRange = !isCompressible(record.type)
  const rangeHeader = req.headers.range
  const ifRange = req.headers['if-range']
  const rangeAllowed = supportsRange && rangeHeader && (!ifRange || etagMatches(ifRange, record.etag))

  if (req.headers['if-none-match'] === record.etag && !rangeAllowed) {
    res.writeHead(304, { ...SECURITY_HEADERS, ETag: record.etag, 'Cache-Control': cacheControl }).end()
    return true
  }

  if (rangeAllowed) {
    const range = parseByteRange(rangeHeader, record.body.length)
    if (range === null) {
      res
        .writeHead(416, {
          ...SECURITY_HEADERS,
          'Content-Range': `bytes */${record.body.length}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': cacheControl,
        })
        .end()
      return true
    }
    if (range !== 'ignore') {
      const slice = record.body.subarray(range.start, range.end + 1)
      sendBuffer(req, res, {
        status: 206,
        headers: {
          'Content-Type': record.type,
          'Cache-Control': cacheControl,
          'Accept-Ranges': 'bytes',
          'Content-Range': `bytes ${range.start}-${range.end}/${record.body.length}`,
        },
        body: slice,
        etag: record.etag,
        compress: false,
      })
      return true
    }
  }

  sendBuffer(req, res, {
    headers: {
      'Content-Type': record.type,
      'Cache-Control': cacheControl,
      ...(supportsRange ? { 'Accept-Ranges': 'bytes' } : {}),
    },
    body: record.body,
    etag: record.etag,
  })
  return true
}

/** مقایسه‌ی ضعیف ETag (W/"x" و "x" یکی‌اند). */
function etagMatches(headerValue, etag) {
  if (!headerValue) return false
  const strip = (tag) => (tag.startsWith('W/') ? tag.slice(2) : tag)
  return String(headerValue)
    .split(',')
    .some((tag) => strip(tag.trim()) === strip(String(etag)))
}

function cacheControlFor(pathname) {
  // Service worker must always revalidate per Web Push best practices.
  if (pathname === '/sw.js') return 'public, max-age=0, must-revalidate'
  // نام فایل‌های Vite هش دارند؛ فونت‌ها هم نسخه‌دار و تغییرناپذیرند.
  if (pathname.startsWith('/assets/') || pathname.startsWith('/fonts/')) {
    return 'public, max-age=31536000, immutable'
  }
  // دارایی‌های ثابت public/ با عمر کش طولانی و stale-while-revalidate.
  if (
    pathname === '/manifest.webmanifest' ||
    pathname === '/brand-logo.png' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/og-default.png' ||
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

// ---------------------------------------------------------------------------
// RSS / SSR
// ---------------------------------------------------------------------------

const templatePath = path.join(distDir, 'index.html')
const manifestPath = path.join(distDir, '.vite', 'manifest.json')
let template = null
let ssrTemplate = null
let baseCssFiles = new Set()
let baseCssText = ''
let ssrRender = null
let viteManifest = null
const manifestCssText = new Map()

async function readDistCss(file) {
  const rel = String(file).replace(/^\/+/, '')
  const resolved = path.resolve(distDir, rel)
  if (!resolved.startsWith(distDir + path.sep)) return null
  try {
    return (await readFile(resolved, 'utf8')).replace(/<\/style/gi, '<\\/style')
  } catch {
    return null
  }
}

async function loadTemplate() {
  template = await readFile(templatePath, 'utf8')
  const matchedFiles = new Set()
  const cssParts = []
  let stripped = template
  for (const match of template.matchAll(/<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>\s*/gi)) {
    const css = await readDistCss(match[1])
    if (css === null) continue
    matchedFiles.add(match[1].replace(/^\/+/, ''))
    cssParts.push(css)
    stripped = stripped.replace(match[0], '')
  }
  baseCssFiles = matchedFiles
  // در سند SSR، HTML و CSS کامل در پاسخ اول آمده است؛ نگه داشتن modulepreloadهای
  // ۱۳۵KB جاوااسکریپت و اسکریپت ورودی در <head> روی شبکه‌های کند موبایل پهنای باند
  // دریافت پوستر هِرو و فونت را اشغال می‌کند. در SSR اسکریپت ورودی به انتهای <body>
  // منتقل می‌شود و modulepreloadها حذف می‌شوند (پوستهٔ SPA دست‌نخورده می‌ماند).
  stripped = stripped.replace(/<link\s+rel="modulepreload"[^>]*>\s*/gi, '')
  const entrySources = []
  stripped = stripped.replace(
    /<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>\s*/gi,
    (_full, src) => {
      entrySources.push(src)
      return ''
    },
  )
  if (entrySources.length) {
    // پس از ثبت اولین پینت معنادار مرورگر (FCP) باندل کلاینت لود می‌شود تا
    // دریافت و اجرای جاوااسکریپت هرگز با FCP/LCP رقابت نکند (به‌جای تایمر
    // حدسی از PerformanceObserver قطعی استفاده می‌شود).
    const srcsJson = JSON.stringify(entrySources)
    const loader = `<script>(function(){var s=${srcsJson},d=0;function go(){if(d)return;d=1;for(var i=0;i<s.length;i++){var el=document.createElement('script');el.type='module';el.crossOrigin='anonymous';el.src=s[i];document.body.appendChild(el)}}function arm(){if('PerformanceObserver'in window){try{var o=new PerformanceObserver(function(l){var e=l.getEntries();for(var i=0;i<e.length;i++){if(e[i].name==='first-contentful-paint'){o.disconnect();setTimeout(go,0);return}}});o.observe({type:'paint',buffered:true})}catch(x){}}setTimeout(go,350)}if(document.readyState==='complete')arm();else addEventListener('load',arm,{once:true});addEventListener('pointerdown',go,{once:true,passive:true});addEventListener('keydown',go,{once:true,passive:true})})()</script>`
    stripped = stripped.replace('</body>', () => `    ${loader}\n  </body>`)
  }
  baseCssText = cssParts.join('\n')
  ssrTemplate = stripped
}

async function loadSsr() {
  manifestCssText.clear()
  try {
    viteManifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    const allCss = new Set()
    for (const entry of Object.values(viteManifest)) {
      for (const file of Array.isArray(entry?.css) ? entry.css : []) {
        allCss.add(file)
      }
    }
    await Promise.all(
      [...allCss].map(async (file) => {
        const css = await readDistCss(file)
        if (css !== null) manifestCssText.set(file, css)
      }),
    )
  } catch {
    viteManifest = null
  }
  try {
    const module = await import(pathToFileURL(ssrEntryPath).href)
    if (typeof module.render !== 'function') throw new Error('render() صادر نشده است')
    ssrRender = module.render
    logLine({ msg: 'ssr bundle loaded', entry: ssrEntryPath, manifest: Boolean(viteManifest) })
  } catch (error) {
    ssrRender = null
    logLine({ msg: 'ssr unavailable; serving SPA shell', error: String(error?.message ?? error) })
  }
}

function collectManifestDeps(key, seen, cssFiles, jsFiles) {
  if (!viteManifest || !key || seen.has(key)) return
  seen.add(key)
  const entry = viteManifest[key]
  if (!entry || typeof entry !== 'object') return
  if (typeof entry.file === 'string' && entry.file.endsWith('.js')) {
    jsFiles.add(entry.file.replace(/^\/+/, ''))
  }
  for (const dep of Array.isArray(entry.imports) ? entry.imports : []) {
    collectManifestDeps(dep, seen, cssFiles, jsFiles)
  }
  for (const file of Array.isArray(entry.css) ? entry.css : []) {
    cssFiles.add(file)
  }
}

function routeStylesHtml(pageFile) {
  const inlineParts = baseCssText ? [baseCssText] : []
  const inlinedUrls = [...baseCssFiles].map((f) => '/' + String(f).replace(/^\/+/, ''))
  const fallbackLinks = []
  if (viteManifest && pageFile) {
    const cssFiles = new Set()
    const jsFiles = new Set()
    collectManifestDeps(pageFile, new Set(), cssFiles, jsFiles)
    for (const file of cssFiles) {
      const normalized = String(file).replace(/^\/+/, '')
      if (baseCssFiles.has(normalized)) continue
      const css = manifestCssText.get(file)
      if (css !== undefined) {
        inlineParts.push(css)
        inlinedUrls.push('/' + normalized)
      } else {
        fallbackLinks.push(`<link rel="stylesheet" crossorigin href="${escapeHtml('/' + normalized)}">`)
      }
    }
  }
  const blocks = []
  if (inlineParts.length) {
    blocks.push(
      `<style data-ssr-css data-css="${escapeHtml(inlinedUrls.join(','))}">${inlineParts.join('\n')}</style>`,
    )
  }
  blocks.push(...fallbackLinks)
  return blocks.length ? `    ${blocks.join('\n    ')}\n` : ''
}

const PRIVATE_SSR_PATTERN =
  /^\/(?:(?:alerts|post-ad\/status)\/|(?:advertise\/status|reset-password|verify-email)(?:[/?]|$))/i

const htmlCache = new Map() // url -> { result, at }
const renderInflight = new Map()

function isSafeRedirectPath(target) {
  return typeof target === 'string' && /^\/(?!\/)[^\r\n\0]*$/.test(target)
}

// مبدأ در JSON-LD/canonical نتیجه جاسازی می‌شود؛ بدون SITE_ORIGIN، هاست‌های
// مختلف باید ورودی کش جدا بگیرند تا یک هاست دلخواه کش دیگران را آلوده نکند.
function htmlCacheKey(url, origin) {
  return `${origin ?? ''}|${url}`
}

function rememberHtml(key, result) {
  htmlCache.delete(key) // ترتیب درج = تازگی؛ مدخل تازه‌شده آخر می‌ایستد
  htmlCache.set(key, { result, at: Date.now() })
  while (htmlCache.size > HTML_CACHE_MAX_ENTRIES) {
    htmlCache.delete(htmlCache.keys().next().value)
  }
}

async function renderFresh(url, origin) {
  const key = htmlCacheKey(url, origin)
  const pending = renderInflight.get(key)
  if (pending) return pending

  const promise = (async () => {
    try {
      // مبدأ در URLهای JSON-LD هم می‌آید؛ پس اولین رندر تعیین می‌کند کش HTML
      // با کدام مبدأ ساخته شود. در تولید SITE_ORIGIN را صریح تنظیم کنید.
      const result = await ssrRender(url, `${API_ORIGIN}/api`, origin ?? '')
      const status = result?.status ?? 200
      const privatePage = PRIVATE_SSR_PATTERN.test(url)
      // ۴۰۴، ۴۱۰، ریدایرکت‌ها و صفحه‌های توکن‌دار خصوصی در htmlCache نمی‌نشینند.
      if (status === 200 && !result?.redirect && !privatePage) {
        rememberHtml(key, result)
        return { ...result, cache: 'miss' }
      }
      htmlCache.delete(key)
      return { ...result, cache: 'bypass' }
    } catch (error) {
      logLine({ msg: 'ssr render failed; falling back to shell', url: redactLogUrl(url), error: String(error?.message ?? error) })
      return null
    } finally {
      renderInflight.delete(key)
    }
  })()

  renderInflight.set(key, promise)
  return promise
}

async function renderCached(url, origin) {
  if (!ssrRender) return null
  if (PRIVATE_SSR_PATTERN.test(url)) return renderFresh(url, origin)
  const cached = htmlCache.get(htmlCacheKey(url, origin))
  const age = cached ? Date.now() - cached.at : Infinity

  if (cached && age < HTML_FRESH_MS) return { ...cached.result, cache: 'hit' }

  if (cached && age < HTML_FRESH_MS + HTML_STALE_MS) {
    // نسخهٔ کهنه فوراً سرو می‌شود و تازه‌سازی در پس‌زمینه انجام می‌گیرد.
    void renderFresh(url, origin)
    return { ...cached.result, cache: 'stale' }
  }

  return renderFresh(url, origin)
}

function buildDocument(result, requestOrigin, url) {
  const title = escapeHtml(result.meta.title)
  const description = escapeHtml(result.meta.description)
  // همهٔ تگ‌های head از `server/head.mjs` می‌آیند؛ همان ماژول در تست با
  // `src/lib/pageHead.ts` مقایسه می‌شود تا SSR و کلاینت از هم جدا نشوند.
  const head = headTagsHtml(result, { origin: requestOrigin ?? '', url })
  const routeCss = routeStylesHtml(result.pageFile)

  return (ssrTemplate ?? template)
    // زبان/جهت خود سند از همان locale صفحه (منبع: `newsHead().locale`) می‌آید.
    // قالب استاتیک `lang="fa" dir="rtl"` دارد؛ بدون این، `/sv` با H1 سوئدی
    // هنوز fa/rtl اعلام می‌شد و hreflang=sv و inLanguage=sv-SE را نقض می‌کرد.
    // از function replacer استفاده می‌شود تا کاراکتر `$` در عنوان/متن/دادهٔ
    // JSON به‌عنوان الگوی جایگزینی (`$&`, `$'`) تفسیر نشود.
    .replace(
      /<html\b[^>]*>/,
      () => `<html lang="${result.locale === 'sv' ? 'sv' : 'fa'}" dir="${result.locale === 'sv' ? 'ltr' : 'rtl'}">`,
    )
    .replace('<!--ssr-head-->', () => head)
    .replace('</head>', () => `${routeCss}  </head>`)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title} | Hamvatan.se</title>`)
    .replace(/<meta\s+name="description"[\s\S]*?\/>/, () => `<meta name="description" content="${description}" />`)
    .replace(
      '<div id="root"></div>',
      () => `<div id="root">${result.html}</div>\n    <script id="__RQ_STATE__" type="application/json">${safeJson(result.state)}</script>`,
    )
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

function wantsHtml(req) {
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

function redirectTrailingSlash(req, res, pathname, search) {
  if (pathname === '/' || !pathname.endsWith('/')) return false
  const normalized = pathname.replace(/\/+$/, '').replace(/^\/{2,}/, '/') || '/'
  if (normalized === pathname) return false
  const origin = siteOriginFor(SITE_ORIGIN, req.headers) || null
  const target = `${normalized}${search}`
  sendBuffer(req, res, {
    status: 301,
    headers: {
      Location: origin ? `${origin}${target}` : target,
      'Cache-Control': 'public, max-age=300',
    },
    body: Buffer.alloc(0),
    compress: false,
  })
  return true
}

async function servePage(req, res, pathname, search) {
  const url = pathname + search
  // canonical و JSON-LD باید همان مبدأ باشند؛ SITE_ORIGIN بر هدر درخواست
  // مقدم است و نسخهٔ مشتق از هدر هم نرمال می‌شود (www→apex، https)، وگرنه
  // www و بدون-www دو نسخهٔ کامل سایت با دو canonical می‌شوند.
  const origin = siteOriginFor(SITE_ORIGIN, req.headers) || null
  const result = await renderCached(url, origin)

  if (!result) {
    sendBuffer(req, res, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Language': 'fa',
        'Cache-Control': 'no-cache',
      },
      body: template,
      etag: null,
      compress: true,
    })
    return 'spa'
  }

  // دو نوع ریدایرکت، دو کد عمداً متفاوت:
  //   - اسلاگ عوض‌شدهٔ خبر/کسب‌وکار → ۳۰۱ دائمی؛ نشانی قدیمی هرگز محتوای خودش
  //     را برنمی‌گرداند و اعتبار بک‌لینک‌ها باید به نشانی تازه منتقل شود.
  //   - `/news/<slug>/sv` بدون ترجمهٔ کامل → ۳۰۲ گذرا؛ افزودن ترجمه بعداً همین
  //     نشانی را زنده می‌کند و ۳۰۱ در مرورگرها ماندگار می‌شد.
  // `max-age=300` عمداً کوتاه است: اگر ریدایرکتی اشتباه ثبت شود، حداکثر پنج
  // دقیقه در کش می‌ماند و اصلاح می‌شود.
  if (result.redirect && isSafeRedirectPath(result.redirect)) {
    sendBuffer(req, res, {
      status: result.redirectStatus === 301 ? 301 : 302,
      headers: {
        Location: origin ? `${origin}${result.redirect}` : result.redirect,
        'Cache-Control': 'public, max-age=300',
      },
      body: Buffer.alloc(0),
      compress: false,
    })
    return 'ssr-redirect'
  }

  const document = buildDocument(result, origin, url)
  const body = Buffer.from(document, 'utf8')
  const status = result.status ?? 200
  const privatePage = PRIVATE_SSR_PATTERN.test(url)

  sendBuffer(req, res, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Language': result.locale === 'sv' ? 'sv' : 'fa',
      ...(privatePage ? { 'Referrer-Policy': 'no-referrer' } : {}),
      'Cache-Control': privatePage
        ? 'private, no-store'
        : status === 410 || status === 404
          ? 'public, max-age=0, must-revalidate'
          : `public, max-age=0, s-maxage=${Math.round(HTML_FRESH_MS / 1000)}, stale-while-revalidate=${Math.round(HTML_STALE_MS / 1000)}`,
      'X-Render': `ssr-${result.cache}${status === 200 ? '' : `-${status}`}`,
      'X-Render-Ms': String(result.renderMs ?? 0),
    },
    body,
    compress: true,
  })
  return `ssr-${result.cache}${status === 200 ? '' : `-${status}`}`
}

function serveSpaShell(req, res) {
  sendBuffer(req, res, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Language': 'fa',
      'Cache-Control': 'no-cache',
    },
    body: template,
    compress: true,
  })
}

// ---------------------------------------------------------------------------
// robots.txt و نقشهٔ سایت
// ---------------------------------------------------------------------------
//
// چرا اینجا و نه در فایل استاتیک: محتوا داینامیک است و نشانی‌ها باید مطلق
// باشند. دادهٔ خام هر بخش از `GET /api/sitemap/:kind` می‌آید (یک کوئری
// ایندکس‌شده، فقط slug + lastmod)؛ XML و ایندکس در همین لایه ساخته و کش
// می‌شوند. ربات‌ها فقط صفحه‌های canonical را می‌گیرند، نه `?cursor=`.

const MAX_AUX_CACHE_ENTRIES = 64
const sitemapCache = new Map() // `${base}|${name}` -> { body, etag, at }
const sitemapInflight = new Map()

function rememberBounded(cache, key, value, maxEntries = MAX_AUX_CACHE_ENTRIES) {
  cache.delete(key)
  cache.set(key, value)
  while (cache.size > maxEntries) {
    cache.delete(cache.keys().next().value)
  }
}

/**
 * مبدأ عمومی برای نشانی‌های مطلق (sitemap/robots/feed). `SITE_ORIGIN` بر هدر
 * درخواست مقدم است و در نبودش `siteOriginFor` هدر را نرمال می‌کند (www→apex،
 * https) تا یک هاست بی‌اعتبار canonical دوم نسازد.
 */
function requestBase(req) {
  return siteOriginFor(SITE_ORIGIN, req.headers, `http://localhost:${PORT}`)
}

function bodyEtag(body) {
  return `"${createHash('sha1').update(body).digest('base64url').slice(0, 27)}"`
}

async function fetchSectionEntries(base, kind) {
  const response = await fetch(`${API_ORIGIN}/api/sitemap/${kind}`, {
    headers: { accept: 'application/json', 'accept-encoding': 'identity' },
    signal: AbortSignal.timeout(SITEMAP_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`sitemap api ${kind}: ${response.status}`)
  const payload = await response.json()
  if (!payload || !Array.isArray(payload.items)) {
    throw new Error(`sitemap api ${kind}: پاسخ نامعتبر`)
  }
  return sectionEntries(base, kind, payload.items)
}

/**
 * تازه‌ترین تاریخ یک بخش، برای `lastmod` صفحهٔ فهرستش در `pages.xml`.
 *
 * خطا کشنده نیست: اگر بخشی در دسترس نباشد همان صفحه بدون `lastmod` می‌ماند و
 * فایل `pages` سالم می‌ماند. تاریخ ساختگی («امروز») درج نمی‌کنیم، وگرنه سیگنال
 * تازگی بی‌معنا می‌شد.
 */
async function fetchSectionLatest(base, kind) {
  try {
    return sectionLatest(await fetchSectionEntries(base, kind))
  } catch (error) {
    logLine({ msg: 'sitemap latest failed', kind, error: String(error?.message ?? error) })
    return null
  }
}

/** نقشهٔ بخش → تازه‌ترین lastmod؛ هر بخش مستقل و موازی (خطای یکی بقیه را نمی‌اندازد). */
async function sectionLastmodsFor(base, sections) {
  const values = await Promise.all(sections.map((kind) => fetchSectionLatest(base, kind)))
  const lastmods = {}
  sections.forEach((kind, index) => {
    if (values[index]) lastmods[kind] = values[index]
  })
  return lastmods
}

async function listPageLastmods(base) {
  return sectionLastmodsFor(base, LIST_PAGE_SECTIONS)
}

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
    // صفحه‌های فهرست `lastmod` واقعی می‌گیرند: تازه‌ترین آیتمِ همان بخش.
    body = renderUrlset(staticEntries(base, await listPageLastmods(base)))
  } else if (SITEMAP_SECTIONS.includes(name)) {
    body = renderUrlset(await fetchSectionEntries(base, name))
  } else {
    throw new Error(`فایل نقشهٔ سایت ناشناخته است: ${name}`)
  }

  const record = { body, etag: bodyEtag(body), at: Date.now() }
  rememberBounded(sitemapCache, `${base}|${name}`, record)
  return record
}

/** تازه‌سازی با dedupe: چند خزندهٔ هم‌زمان یک بار ساخت را شروع می‌کنند. */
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

  if (cached && age < SITEMAP_TTL_MS) return cached

  // stale-while-revalidate: نسخهٔ کهنه فوراً سرو می‌شود، ساخت تازه در پس‌زمینه.
  if (cached && age < SITEMAP_TTL_MS + SITEMAP_STALE_MS) {
    void refreshSitemap(base, name).catch(() => {})
    return cached
  }

  try {
    return await refreshSitemap(base, name)
  } catch (error) {
    // اگر ساخت شکست خورد ولی نسخهٔ سالم قبلی داریم، همان را بده (کش ما در
    // این حالت فقط از پنجرهٔ کهنگی بیرون رفته، خراب نشده).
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
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': SITEMAP_CACHE_CONTROL },
    body: Buffer.from(record.body, 'utf8'),
    etag: record.etag,
  })
}

async function serveSitemap(req, res, name) {
  try {
    sendSitemap(req, res, await getSitemap(requestBase(req), name))
    return 'sitemap'
  } catch {
    // XML ناقص/HTML با کد ۲۰۰ بدتر از خطای صریح است؛ خزنده بعداً دوباره می‌آید.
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

// ---------------------------------------------------------------------------
// فید Atom اخبار
// ---------------------------------------------------------------------------
//
// فید کانال توزیع است (aggregator، ربات تلگرام، خبرنامه) و مکمل hreflang:
// هر خبر یک ورودی فارسی دارد و اگر ترجمهٔ کامل سوئدی داشته باشد یک ورودی
// سوئدی با لینک‌های متقابل. داده از همان `GET /api/news` می‌آید تا فید و سایت
// هرگز دو تعریف از «خبر منتشرشده» نداشته باشند؛ XML در `server/feed.mjs`
// ساخته می‌شود (ماژول خالص و تست‌شده).

const FEED_PATH = '/feed.xml'
const FEED_LIMIT = Number(process.env.FEED_LIMIT ?? 50)
const FEED_TTL_MS = Number(process.env.FEED_TTL_MS ?? 300_000)
const FEED_CACHE_CONTROL = 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600'
// همان توضیحی که سایت در متای پیش‌فرض دارد؛ فید نباید چیز دیگری بگوید.
const FEED_SUBTITLE =
  'اخبار روز سوئد به فارسی، آگهی‌های کاریابی و آگهی‌های متفرقه برای ایرانیان سوئد.'

const feedCache = new Map() // base -> { body, etag, at }
const feedInflight = new Map()

async function buildFeed(base) {
  const response = await fetch(`${API_ORIGIN}/api/news?limit=${FEED_LIMIT}`, {
    headers: { accept: 'application/json', 'accept-encoding': 'identity' },
    signal: AbortSignal.timeout(SITEMAP_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`feed api: ${response.status}`)
  const payload = await response.json()
  if (!payload || !Array.isArray(payload.items)) throw new Error('feed api: پاسخ نامعتبر')

  const body = renderAtomFeed({
    origin: base,
    items: payload.items,
    limit: FEED_LIMIT,
    title: 'Hamvatan.se — اخبار سوئد به فارسی',
    subtitle: FEED_SUBTITLE,
  })
  const record = { body, etag: bodyEtag(body), at: Date.now() }
  rememberBounded(feedCache, base, record)
  return record
}

/** تازه‌سازی با dedupe: چند خوانندهٔ هم‌زمان یک بار ساخت را شروع می‌کنند. */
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

async function serveFeed(req, res) {
  const base = requestBase(req)
  let record = feedCache.get(base)
  const age = record ? Date.now() - record.at : Infinity

  if (!record || age >= FEED_TTL_MS) {
    try {
      record = await refreshFeed(base)
    } catch {
      // فید کهنه از ۵۰۳ بهتر است، مگر اینکه هیچ نسخهٔ سالمی نداشته باشیم.
      if (!record) {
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
      record = { ...record, at: Date.now() }
    }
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
    res.writeHead(304, { ...SECURITY_HEADERS, ETag: etag, 'Cache-Control': 'public, max-age=3600' }).end()
    return 'robots'
  }
  sendBuffer(req, res, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
    body,
    etag,
  })
  return 'robots'
}

// ---------------------------------------------------------------------------
// کش مشترک API
// ---------------------------------------------------------------------------

const apiCache = new Map() // key -> entry
const apiInflight = new Map() // key -> Promise<entry|null>
let apiCacheBytes = 0

// مسیرهایی که هرگز در کش مشترک نمی‌نشینند، حتی اگر روزی هدر کش اشتباهی
// برگردانند. لایهٔ دفاعی دوم علاوه بر هدرهای خود پاسخ است.
const PRIVATE_API_PREFIXES = [
  '/api/auth',
  '/api/admin',
  '/api/me',
  '/api/account',
  '/api/session',
  '/api/users',
  '/api/alerts',
  '/api/ingest',
  '/api/ad-reports',
]

const PRIVATE_STATUS_ROUTE = /^\/api\/(?:jobs|classifieds|ad-requests)\/status(?:\/|$)/i
const MAX_BODY_BYTES = 4 * 1024 * 1024
const BODY_READ_TIMEOUT_MS = 15_000
const UPSTREAM_TIMEOUT_MS = 20_000
const TRUST_PROXY_FORWARDED = ['1', 'true', 'yes', 'on'].includes(
  String(process.env.TRUST_PROXY ?? '').toLowerCase(),
)

/** درخواستی که هویت کاربر را همراه دارد هرگز به کش مشترک نمی‌رود. */
function requestCarriesIdentity(req) {
  return Boolean(req.headers.authorization || req.headers.cookie || req.headers['x-ingest-key'])
}

function isPrivateApiPath(pathname) {
  if (PRIVATE_STATUS_ROUTE.test(pathname)) return true
  return PRIVATE_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

function parseCacheControl(value) {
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

function rememberApiEntry(key, entry) {
  const previous = apiCache.get(key)
  if (previous) apiCacheBytes -= previous.body.length
  apiCache.set(key, entry)
  apiCacheBytes += entry.body.length

  while (apiCacheBytes > CACHE_MAX_BYTES) {
    const oldestKey = apiCache.keys().next().value
    if (oldestKey === undefined) break
    const oldest = apiCache.get(oldestKey)
    apiCacheBytes -= oldest?.body.length ?? 0
    apiCache.delete(oldestKey)
  }
}

function cacheableEntry(upstream, body) {
  // پاسخ کوکی‌دار یا Vary وابسته به هویت، هرگز نباید بین کاربران مشترک شود.
  if (upstream.headers.get('set-cookie')) return null
  const vary = String(upstream.headers.get('vary') ?? '').toLowerCase()
  if (vary.includes('*') || vary.includes('cookie') || vary.includes('authorization')) return null

  const cacheControl = upstream.headers.get('cache-control') ?? ''
  const parsed = parseCacheControl(cacheControl)
  if (parsed.noStore || parsed.isPrivate || parsed.maxAge <= 0) return null

  const now = Date.now()
  return {
    body,
    contentType: upstream.headers.get('content-type') ?? 'application/octet-stream',
    cacheControl,
    etag: upstream.headers.get('etag'),
    compressed: {},
    storedAt: now,
    freshUntil: now + parsed.maxAge * 1000,
    staleUntil: now + (parsed.maxAge + parsed.staleWhileRevalidate) * 1000,
    status: upstream.status,
  }
}

function upstreamHeaders(req) {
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
    'if-none-match',
  ]) {
    if (req.headers[name]) headers[name] = req.headers[name]
  }
  headers['accept-encoding'] = 'identity'
  const peer = req.socket?.remoteAddress
  const isTrustedPeer =
    TRUST_PROXY_FORWARDED ||
    peer === '127.0.0.1' ||
    peer === '::1' ||
    peer === '::ffff:127.0.0.1'
  const forwarded = isTrustedPeer ? req.headers['x-forwarded-for'] : undefined
  const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : peer
  if (ip) headers['x-forwarded-for'] = ip
  return headers
}

class PayloadTooLargeError extends Error {
  constructor() {
    super('payload_too_large')
    this.statusCode = 413
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let bytes = 0
    const timer = setTimeout(() => {
      cleanup()
      req.destroy()
      reject(new Error('body_read_timeout'))
    }, BODY_READ_TIMEOUT_MS)

    const onData = (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) {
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

async function fetchUpstream(req, body) {
  const response = await fetch(`${API_ORIGIN}${req.url}`, {
    method: req.method,
    headers: upstreamHeaders(req),
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
    redirect: 'manual',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  })
  const payload = Buffer.from(await response.arrayBuffer())
  return { response, payload }
}

async function fetchAndCache(req, body, key) {
  try {
    const { response, payload } = await fetchUpstream(req, body)
    const entry = response.ok ? cacheableEntry(response, payload) : null
    if (key && entry) rememberApiEntry(key, entry)
    return { response, payload, entry }
  } catch (error) {
    logLine({ msg: 'api proxy failed', key, error: String(error?.message ?? error) })
    return null
  }
}

/** درخواست‌های هم‌زمان یک key فقط یک بار به بک‌اند می‌روند (cache stampede). */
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

async function proxyApi(req, res, body) {
  const method = req.method ?? 'GET'
  const key = `${method} ${req.url}`
  const pathname = new URL(req.url ?? '/', 'http://origin.local').pathname
  const personalized = requestCarriesIdentity(req) || isPrivateApiPath(pathname)

  // نوشتن‌ها هرگز کش یا تکرار نمی‌شوند: هر POST/PATCH فقط یک بار به بک‌اند می‌رود.
  if (method !== 'GET' && method !== 'HEAD') {
    const result = await fetchAndCache(req, body, null)
    if (!result) return upstreamError(res)
    return sendPlainApi(req, res, result.response, result.payload)
  }

  // درخواست هویت‌دار نه از کش می‌خواند نه در آن می‌نویسد.
  if (personalized) {
    const result = await fetchAndCache(req, body, null)
    if (!result) return upstreamError(res)
    return sendPlainApi(req, res, result.response, result.payload)
  }

  const cached = apiCache.get(key)
  if (cached) {
    if (Date.now() < cached.freshUntil) return sendApi(req, res, cached, 'hit')
    if (Date.now() < cached.staleUntil) {
      // stale-while-revalidate: پاسخ کهنه فوراً، تازه‌سازی در پس‌زمینه.
      void singleFlight(`revalidate ${key}`, () => fetchAndCache(req, undefined, key))
      return sendApi(req, res, cached, 'stale')
    }
  }

  const result = await singleFlight(key, () => fetchAndCache(req, body, key))
  if (!result) return upstreamError(res)
  if (result.entry) return sendApi(req, res, result.entry, 'miss')
  return sendPlainApi(req, res, result.response, result.payload)
}

function sendApi(req, res, entry, state) {
  // مرورگر بدنه را دارد و فقط تأیید می‌خواهد؛ بدنه‌ی کش‌شده دوباره فرستاده نمی‌شود.
  if (entry.etag && etagMatches(req.headers['if-none-match'], entry.etag)) {
    res.writeHead(304, {
      ...SECURITY_HEADERS,
      ETag: entry.etag,
      'Cache-Control': entry.cacheControl,
      'X-Origin-Cache': state,
      Age: String(Math.max(0, Math.round((Date.now() - entry.storedAt) / 1000))),
      Vary: 'Accept-Encoding',
    })
    res.end()
    return
  }

  const headers = {
    'Content-Type': entry.contentType,
    'Cache-Control': entry.cacheControl,
    'X-Origin-Cache': state,
    Age: String(Math.max(0, Math.round((Date.now() - entry.storedAt) / 1000))),
  }
  if (entry.etag) headers.ETag = entry.etag
  sendBuffer(req, res, {
    status: entry.status,
    headers,
    body: entry.body,
    compressed: entry.compressed,
    compress: true,
  })
}

function sendPlainApi(req, res, upstream, payload) {
  // بک‌اند گفت «همان را که داری»: ۳۰۴ را با هدرهای اعتبارسنجی رد می‌کنیم.
  if (upstream.status === 304) {
    const headers = { ...SECURITY_HEADERS, Vary: 'Accept-Encoding' }
    for (const name of ['etag', 'cache-control']) {
      const value = upstream.headers.get(name)
      if (value) headers[name === 'etag' ? 'ETag' : 'Cache-Control'] = value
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

// ---------------------------------------------------------------------------
// سرور
// ---------------------------------------------------------------------------

await loadTemplate()
await loadSsr()

const server = http.createServer(async (req, res) => {
  const startedAt = Date.now()
  let parsed
  try {
    parsed = new URL(req.url ?? '/', 'http://localhost')
  } catch {
    res.writeHead(400, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }).end('bad request')
    return
  }
  const pathname = parsed.pathname
  let renderMode = null

  try {
    if (pathname.startsWith('/api/') || pathname === '/api') {
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req)
      renderMode = 'api'
      await proxyApi(req, res, body)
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
          if (redirectTrailingSlash(req, res, pathname, parsed.search)) renderMode = 'redirect-slash'
          else if (wantsHtml(req)) renderMode = await servePage(req, res, pathname, parsed.search)
          else serveSpaShell(req, res)
        }
      } else if (redirectTrailingSlash(req, res, pathname, parsed.search)) {
        renderMode = 'redirect-slash'
      } else if (wantsHtml(req)) {
        renderMode = await servePage(req, res, pathname, parsed.search)
      } else {
        serveSpaShell(req, res)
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

server.listen(PORT, HOST, () => {
  logLine({
    msg: 'origin listening',
    url: `http://${HOST}:${PORT}`,
    apiOrigin: API_ORIGIN,
    ssr: Boolean(ssrRender),
    // مبدأ canonical صریح نیست؟ یعنی هر هاست/پروتکلی که به این سرور برسد
    // نرمال می‌شود ولی ریدایرکت ۳۰۱ www→apex/http→https باید در لبه باشد.
    siteOrigin: SITE_ORIGIN || 'derived from request headers (www→apex, https)',
    sitemapTtlMs: SITEMAP_TTL_MS,
    cacheMaxBytes: CACHE_MAX_BYTES,
  })
  // پیش‌گرم‌کردن صفحهٔ خانه در آغاز به‌کار سرور تا اولین بازدیدکننده هم TTFB چند میلی‌ثانیه‌ای بگیرد.
  if (ssrRender) {
    const warmOrigin = SITE_ORIGIN || `http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}`
    void renderFresh('/', warmOrigin)
  }
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    logLine({ msg: 'shutting down', signal })
    server.close(() => process.exit(0))
  })
}
