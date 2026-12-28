import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin, type ProxyOptions } from 'vite'
import { renderAtomFeed, type FeedNewsItem } from './server/feed.mjs'
// @ts-expect-error server/sitemap.mjs has no .d.mts declaration file
import { LIST_PAGE_SECTIONS, SITEMAP_FILES, SITEMAP_SECTIONS, renderSitemapIndex, renderUrlset, robotsTxt, sectionEntries, sectionLatest, staticEntries } from './server/sitemap.mjs'
import { siteOriginFor } from './server/siteOrigin.mjs'
import { APP_NAME } from './src/config/brand.ts'

const PROJECT_ROOT = realpathSync.native(fileURLToPath(new URL('.', import.meta.url)))
const SRC_DIR = realpathSync.native(fileURLToPath(new URL('./src', import.meta.url)))

const API_PROXY_TARGET = process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:3000'
const DEV_FALLBACK_ORIGIN = 'http://localhost:5180'

function sendText(req: IncomingMessage, res: ServerResponse, status: number, contentType: string, body: string) {
  const payload = Buffer.from(body, 'utf8')
  res.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache',
    'Content-Length': String(payload.length),
  })
  if (req.method === 'HEAD') res.end()
  else res.end(payload)
}

async function fetchJson(url: string) {
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'accept-encoding': 'identity' },
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

function createSeoMiddleware(defaultOrigin: string) {
  return async (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()

    const pathname = new URL(req.url ?? '/', defaultOrigin).pathname
    const origin = siteOriginFor('', req.headers, defaultOrigin)

    if (pathname === '/robots.txt') {
      return sendText(req, res, 200, 'text/plain; charset=utf-8', robotsTxt(origin))
    }

    if (pathname === '/sitemap.xml') {
      const sectionLastmods: Record<string, string> = {}
      await Promise.all(
        SITEMAP_SECTIONS.map(async (kind: string) => {
          try {
            const payload = (await fetchJson(`${API_PROXY_TARGET}/api/sitemap/${kind}`)) as {
              items?: unknown[]
            }
            const latest = sectionLatest(sectionEntries(origin, kind, payload?.items ?? []))
            if (latest) sectionLastmods[kind] = latest
          } catch {
            // در دسترس نبودن بک‌اند فقط lastmod را حذف می‌کند.
          }
        }),
      )
      const pagesLatest = LIST_PAGE_SECTIONS
        .map((kind: string) => sectionLastmods[kind])
        .filter((value: string | undefined): value is string => Boolean(value))
        .sort()
        .at(-1)
      const xml = renderSitemapIndex(
        SITEMAP_FILES.map((file: string) => ({
          loc: `${origin}/sitemaps/${file}.xml`,
          lastmod: file === 'pages' ? pagesLatest : sectionLastmods[file],
        })),
      )
      return sendText(req, res, 200, 'application/xml; charset=utf-8', xml)
    }

    if (pathname.startsWith('/sitemaps/') && pathname.endsWith('.xml')) {
      const name = pathname.slice('/sitemaps/'.length, -'.xml'.length)
      if (!SITEMAP_FILES.includes(name)) return next()

      try {
        if (name === 'pages') {
          const lastmods: Record<string, string> = {}
          await Promise.all(
            LIST_PAGE_SECTIONS.map(async (kind: string) => {
              try {
                const payload = (await fetchJson(`${API_PROXY_TARGET}/api/sitemap/${kind}`)) as {
                  items?: unknown[]
                }
                const latest = sectionLatest(sectionEntries(origin, kind, payload?.items ?? []))
                if (latest) lastmods[kind] = latest
              } catch {
                // اگر بک‌اند در دسترس نباشد، pages بدون lastmod تولید می‌شود.
              }
            }),
          )
          return sendText(
            req,
            res,
            200,
            'application/xml; charset=utf-8',
            renderUrlset(staticEntries(origin, lastmods)),
          )
        }

        if (SITEMAP_SECTIONS.includes(name)) {
          const payload = (await fetchJson(`${API_PROXY_TARGET}/api/sitemap/${name}`)) as {
            items?: unknown[]
          }
          return sendText(
            req,
            res,
            200,
            'application/xml; charset=utf-8',
            renderUrlset(sectionEntries(origin, name, payload?.items ?? [])),
          )
        }
      } catch {
        return sendText(req, res, 503, 'text/plain; charset=utf-8', 'sitemap temporarily unavailable')
      }
    }

    if (pathname === '/feed.xml') {
      try {
        const payload = (await fetchJson(`${API_PROXY_TARGET}/api/news?limit=50`)) as {
          items?: FeedNewsItem[]
        }
        const xml = renderAtomFeed({
          origin,
          items: Array.isArray(payload?.items) ? payload.items : [],
          limit: 50,
          title: `${APP_NAME} — اخبار سوئد به فارسی`,
          subtitle: 'اخبار روز سوئد به فارسی، آگهی‌های کاریابی و آگهی‌های متفرقه برای ایرانیان سوئد.',
        })
        return sendText(req, res, 200, 'application/atom+xml; charset=utf-8', xml)
      } catch {
        return sendText(req, res, 503, 'text/plain; charset=utf-8', 'feed temporarily unavailable')
      }
    }

    return next()
  }
}

// در dev و preview مسیرهای robots.txt، نقشهٔ سایت و فید باید پاسخ واقعی
// بدهند تا به fallback SPA (HTML) نخورند.
function seoDevRoutes(): Plugin {
  return {
    name: 'seo-dev-routes',
    configureServer(server) {
      server.middlewares.use(createSeoMiddleware(DEV_FALLBACK_ORIGIN))
    },
    configurePreviewServer(server) {
      server.middlewares.use(createSeoMiddleware('http://127.0.0.1:4173'))
    },
  }
}

function createApiProxy(target: string): ProxyOptions {
  let lastLoggedAt = 0
  return {
    target,
    changeOrigin: false,
    configure(proxy) {
      proxy.on('error', (error, req, res) => {
        const now = Date.now()
        if (now - lastLoggedAt > 5000) {
          lastLoggedAt = now
          console.warn(
            `[vite-proxy] Backend at ${target} is unreachable (${req.url ?? '/api'}): ${error.message}. Start backend with "npm --prefix backend run dev".`,
          )
        }
        if ('writeHead' in res && !res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(
            JSON.stringify({
              message: 'سرور API در دسترس نیست؛ لطفاً سرور backend را اجرا کنید.',
              code: 'backend_unavailable',
            }),
          )
        }
      })
    },
  }
}

// نام برند در index.html از همان منبع کد (src/config/brand.ts) پر می‌شود؛
// بنابراین عنوان/توضیح اولیه برای سئو و اولین پینت درست است و نسخه‌ی دوم editable ندارد.
function brandHtml(): Plugin {
  return {
    name: 'brand-html',
    transformIndexHtml(html: string) {
      return html.replaceAll('%APP_NAME%', APP_NAME)
    },
  }
}

function skipInlinedSsrCss(): Plugin {
  return {
    name: 'skip-inlined-ssr-css',
    apply(config, env) {
      return env.command === 'build' && !config.build?.ssr
    },
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || !chunk.isEntry) continue
        if (!chunk.code.includes('.styles.add(')) continue
        const pattern =
          /([a-zA-Z_$][\w$]*)\.rel===(['"`])stylesheet\2&&([a-zA-Z_$][\w$]*)\.styles\.add\(\1\.href\)\}\}/
        if (!pattern.test(chunk.code)) {
          throw new Error(`skip-inlined-ssr-css: unexpected Vite preload helper in ${chunk.fileName}`)
        }
        chunk.code = chunk.code.replace(
          pattern,
          (_match, item: string, quote: string, seen: string) =>
            `${item}.rel===${quote}stylesheet${quote}&&${seen}.styles.add(${item}.href)};for(const _c of(document.querySelector('style[data-ssr-css]')?.dataset.css||'').split(','))_c&&${seen}.styles.add(new URL(_c,location.origin).href)}`,
        )
      }
    },
  }
}

// مانیفست برای خوانایی در `public/` چندخطی می‌ماند؛ نسخهٔ ساخته‌شده فشرده است تا
// فاصله/خط‌های تکراری از بودجهٔ بایت `dist` کم نکنند (مرورگر همیشه مانیفست را
// می‌گیرد، پس این بایت‌ها در مسیر واقعی هزینه‌اند).
function compactManifest(): Plugin {
  return {
    name: 'compact-manifest',
    apply: 'build',
    closeBundle() {
      const file = fileURLToPath(new URL('./dist/manifest.webmanifest', import.meta.url))
      try {
        writeFileSync(file, JSON.stringify(JSON.parse(readFileSync(file, 'utf8'))))
      } catch {
        // بدون مانیفست در خروجی (مثل build تستی) چیزی برای فشرده‌کردن نیست.
      }
      const viteManifestFile = fileURLToPath(new URL('./dist/.vite/manifest.json', import.meta.url))
      try {
        const raw = JSON.parse(readFileSync(viteManifestFile, 'utf8')) as Record<
          string,
          { file?: string; css?: string[]; imports?: string[] }
        >
        const slim: Record<string, { file?: string; css?: string[]; imports?: string[] }> = {}
        for (const [key, entry] of Object.entries(raw)) {
          if (!entry?.file && !entry?.css?.length && !entry?.imports?.length) continue
          slim[key] = {
            ...(entry.file ? { file: entry.file } : {}),
            ...(entry.css?.length ? { css: entry.css } : {}),
            ...(entry.imports?.length ? { imports: entry.imports } : {}),
          }
        }
        writeFileSync(viteManifestFile, JSON.stringify(slim))
      } catch {
        // در بیلد SSR وجود ندارد.
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  root: PROJECT_ROOT,
  plugins: [react(), brandHtml(), seoDevRoutes(), compactManifest(), skipInlinedSsrCss()],
  resolve: {
    // ایمپورت مطلق: import HomePage from '@/pages/HomePage/HomePage'
    alias: {
      '@': SRC_DIR,
    },
    dedupe: ['react', 'react-dom'],
  },
  server: {
    // پورت ۵۱۷۳/۵۱۷۴ در این ماشین به پروژه‌های دیگری تعلق دارند؛ سایت روی ۵۱۸۰ می‌آید.
    port: 5180,
    // اگر پورت مشغول باشد Vite بی‌صدا پورت دیگری نمی‌گیرد (مبدأ در بک‌اند ثبت است).
    strictPort: true,
    host: true,
    // پیکربندی دسترسی فایل‌سیستم سرور توسعه
    fs: {
      allow: [PROJECT_ROOT],
    },
    // درخواست‌های /api به بک‌اند می‌رسد؛ همین‌طور کوکی نشست same-origin می‌ماند.
    proxy: {
      '/api': createApiProxy(API_PROXY_TARGET),
    },
  },
  // پیش‌نمایش باندل ساخته‌شده (هارنس UI) هم مثل dev باید /api را پروکسی کند.
  preview: {
    host: '127.0.0.1',
    proxy: {
      '/api': createApiProxy(API_PROXY_TARGET),
    },
  },
  build: {
    manifest: !isSsrBuild,
    sourcemap: false,
    rollupOptions: {
      // ماژول‌های Capacitor فقط داخل پوستهٔ موبایل (`vite.config.app.ts`) و پشت بررسی
      // زمان اجرا صدا زده می‌شوند؛ در بیلد وب و SSR از باندل کنار گذاشته می‌شوند.
      external: ['@capacitor/core', '@capacitor/app', '@capacitor/push-notifications'],
      // باندل SSR یک فایل ورودی است و تقسیم وندور برایش معنا ندارد؛ تابع
      // manualChunks فقط برای باندل مرورگر اعمال می‌شود.
      output: isSsrBuild
        ? {}
        : {
            // وندورها از کد اپ جدا می‌شوند تا مرورگر بتواند آن‌ها را طولانی‌مدت کش کند.
            // (Rolldown فقط فرم تابعی را می‌پذیرد)
            manualChunks(id: string) {
              if (!id.includes('node_modules')) return
              if (/node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/.test(id)) {
                return 'react'
              }
              if (/node_modules[\\/](@tanstack|axios)[\\/]/.test(id)) {
                return 'data'
              }
            },
          },
    },
  },
}))
