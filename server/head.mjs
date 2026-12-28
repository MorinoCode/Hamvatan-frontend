/**
 * ساخت تگ‌های `<head>` صفحه در سرور — تنها جای تولید آن‌ها برای SSR.
 *
 * این ماژول از `server/origin.mjs` جدا شده تا هم قابل تست باشد و هم با
 * `src/lib/pageHead.ts` (همتای کلاینتی‌اش) مقایسه شود:
 * `src/test/headParity.test.ts` همان ورودی‌ها را به هر دو می‌دهد و انتظار
 * برابری کامل تگ‌ها را دارد. بدون این جداسازی، ناوبری SPA و HTML اولیه
 * می‌توانند بی‌صدا از هم جدا شوند (canonical/hreflang/og:image).
 *
 * قواعد (همان قواعد کلاینت):
 *   - canonical خودارجاع، بدون اسلش انتهایی و بدون کوئری؛ صفحهٔ ۴۰۴ هیچ canonical ندارد.
 *   - canonical، hreflang و og:image باید مطلق باشند؛ مبدأ از `SITE_ORIGIN` یا
 *     نسخهٔ نرمال‌شدهٔ هدر درخواست می‌آید (`server/siteOrigin.mjs`: www→apex، https).
 *   - صفحهٔ ۴۰۴/۴۱۰ و صفحه‌های توکن‌دار `robots` می‌گیرند.
 *   - og:locale:alternate فقط وقتی نسخهٔ زبان دیگر واقعاً وجود دارد.
 *   - JSON-LD فقط سمت سرور می‌آید (کلاینت آن را بازنویسی نمی‌کند).
 */

import { renderJsonLdScript } from './jsonld.mjs'
import { normalizeSecurityPath } from './proxyGuard.mjs'

const SITE_NAME = 'Hamvatan.se'

/**
 * تصویر پیش‌فرض کارت اشتراک‌گذاری — آینهٔ ثابت‌های `src/lib/siteCopy.ts`.
 * فایل واقعی `frontend/public/og-default.png` با ابعاد ۱۲۰۰×۶۳۰ است و
 * `src/test/pageHead.test.ts` ابعاد را از هدر PNG می‌خواند.
 */
export const DEFAULT_OG_IMAGE = '/og-default.png'
export const DEFAULT_OG_IMAGE_ALT = 'Hamvatan.se — اخبار سوئد به فارسی'
export const DEFAULT_OG_IMAGE_WIDTH = 1200
export const DEFAULT_OG_IMAGE_HEIGHT = 630

/** مسیرهای توکن‌دار (پیگیری/مدیریت، بازیابی رمز، تأیید ایمیل) که robots خودشان را می‌بندند. */
const PRIVATE_PAGE_PATTERN =
  /^\/(?:(?:alerts|post-ad\/status)\/|(?:advertise\/status|reset-password|verify-email)(?:[/?]|$))/i

/** متن ایمن برای عنوان/توضیح و مقادیر attribute. */
export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/**
 * پارامترهای صفحه‌بندی که هرگز در canonical نمی‌آیند (آینهٔ `PAGINATION_PARAMS`
 * در `src/lib/pageHead.ts`).
 */
// `trail` هم بخشی از زنجیرهٔ keyset است (cursorهای صفحه‌های قبل)؛ آینهٔ صفحهٔ
// کلاینت؛ اگر در canonical بماند، هر صفحه canonical یکتای خودش را می‌گیرد.
const PAGINATION_PARAMS = ['cursor', 'trail', 'limit', 'offset', 'page']
const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'msclkid',
  'dclid',
  'mc_cid',
  'mc_eid',
  '_cb',
])

function isStrippedCanonicalParam(key) {
  const lower = key.toLowerCase()
  return (
    PAGINATION_PARAMS.includes(lower) ||
    TRACKING_PARAMS.has(lower) ||
    lower.startsWith('utm_')
  )
}

/**
 * صفحهٔ نتیجهٔ جست‌وجو (`?q=` غیرخالی)؛ آینهٔ `isSearchResultPath` در
 * `src/lib/pageHead.ts`.
 *
 * این صفحه‌ها محتوای نازک و تکرارپذیرند: بدنه‌شان همان کارت‌های فهرست با یک
 * فیلتر دلخواه است و برای هر عبارت یک نشانی تازه می‌سازند. با `noindex, follow`
 * از ایندکس بیرون می‌مانند ولی پیوند کارت‌ها دنبال می‌شود؛ فیلتر `category`
 * (بدون `q`) ایندکس‌پذیر می‌ماند. `q` خالی یا فقط فاصله صفحهٔ دیگری نیست.
 */
export function isSearchResultPath(url) {
  const rawQuery = String(url ?? '').split('#')[0].split('?')[1] ?? ''
  if (!rawQuery) return false
  const q = new URLSearchParams(rawQuery).get('q') ?? ''
  return q.trim().length > 0
}

/**
 * مسیر canonical: بدون پارامترهای صفحه‌بندی، با فیلترهای پایدار مرتب‌شده و
 * بدون اسلش انتهایی.
 *
 * فهرست‌ها keyset هستند و `?cursor=` نشانه‌ای گذرا و مبهم است؛ canonical شامل
 * آن یعنی هر صفحهٔ عمیق یک URL ناپایدار و خودارجاع. صفحه‌های یک فهرست به
 * نشانی تمیز همان فهرست اشاره می‌کنند، ولی فیلترهای واقعی (`q`, `category`)
 * می‌مانند چون محتوا را عوض می‌کنند. این تابع آینهٔ `canonicalPath` کلاینت
 * است و `src/test/listCanonical.test.ts` برابری دو طرف را می‌سنجد.
 */
export function cleanPagePath(url) {
  const [rawPath, rawQuery = ''] = String(url ?? '').split('#')[0].split('?')
  const pathname = rawPath.replace(/\/+$/, '') || '/'
  if (!rawQuery) return pathname

  const kept = []
  for (const [rawKey, value] of new URLSearchParams(rawQuery)) {
    const key = rawKey.trim()
    if (!key || isStrippedCanonicalParam(key)) continue
    if (!value.trim()) continue
    kept.push([key, value])
  }
  kept.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

  const query = kept
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
  return query ? `${pathname}?${query}` : pathname
}

/**
 * زبانی که alternate دارد ولی خود صفحه نیست؛ `null` یعنی نسخهٔ زبان دیگری
 * وجود ندارد و `og:locale:alternate` نباید ساخته شود.
 */
function otherLocaleOf(alternates, locale) {
  const wanted = locale === 'sv' ? 'fa' : 'sv'
  return (alternates ?? []).some((alternate) => alternate.hreflang === wanted) ? wanted : null
}

function absolute(origin, value) {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  return `${origin}${value}`
}

/**
 * رشتهٔ HTML همهٔ تگ‌های head (بدون `<title>` و `<meta description>` قالب که
 * جای دیگری جایگزین می‌شوند). ورودی همان شکل `RenderResult` در entry-server است.
 */
export function headTagsHtml(result, { origin = '', url = '/', siteName = SITE_NAME } = {}) {
  const title = escapeHtml(result.meta.title)
  const description = escapeHtml(result.meta.description)
  const missingPage = result.status === 404
  const gonePage = result.status === 410
  const privatePage = PRIVATE_PAGE_PATTERN.test(normalizeSecurityPath(url))

  // صفحهٔ ۴۰۴ و مسیرهای خصوصی/توکن‌دار هیچ canonical ندارند — نه به خودشان
  // و نه به دیگری تا نه صفحهٔ خالی ایندکس شود و نه توکن به canonical/og:url نشت کند.
  const canonicalUrlPath =
    missingPage || privatePage
      ? null
      : result.canonicalPath === null
        ? null
        : cleanPagePath(result.canonicalPath ?? url)
  const canonical = canonicalUrlPath === null ? null : origin ? `${origin}${canonicalUrlPath}` : canonicalUrlPath

  const alternates = (result.alternates ?? []).map((alternate) => ({
    hreflang: alternate.hreflang,
    href: `${origin}${alternate.path}`,
  }))
  const otherLocale = otherLocaleOf(result.alternates, result.locale)
  // کارت اشتراک‌گذاری هیچ‌وقت بی‌تصویر نیست: کاور خبر اگر باشد، وگرنه تصویر
  // برند. ابعاد فقط برای تصویر پیش‌فرض اعلام می‌شود (کاور خبر ابعاد ناشناخته).
  const customImage = absolute(origin, result.meta.image)
  const image = customImage ?? absolute(origin, DEFAULT_OG_IMAGE)
  const imageAlt = escapeHtml(customImage ? result.meta.title : DEFAULT_OG_IMAGE_ALT)
  const jsonLd = renderJsonLdScript(result.jsonLd)
  // کاور خبر همان تصویری است که در مارک‌آپ eager و با fetchpriority=high
  // می‌آید؛ preload همان رشتهٔ `src` را (بدون srcset، چون `<img>` کاور ساده
  // است) جلوتر شروع می‌کند و انتخاب کاندید دیگری رخ نمی‌دهد. صفحه‌های بدون
  // کاور (فهرست/۴۰۴/۴۱۰/آگهی) هیچ preloadی نمی‌گیرند.
  const cover = result.meta.preloadImage
  const preloadImage = cover ? absolute(origin, cover.href) : null
  // همان کاندید اول <picture> (AVIF) با همان srcset/sizes؛ `type` باعث می‌شود
  // مرورگر بدون پشتیبانی AVIF این preload را رد کند (نه اینکه WebP اضافی بیاورد).
  const coverAttrs = cover?.srcSet
    ? ` imagesrcset="${escapeHtml(cover.srcSet)}" imagesizes="${escapeHtml(cover.sizes ?? '')}"` +
      (cover.type ? ` type="${escapeHtml(cover.type)}"` : '')
    : ''
  // صفحهٔ `?q=`: canonical خودش را دارد (canonicalPath عمداً `q` را نگه
  // می‌دارد) ولی نباید ایندکس شود؛ URL خام درخواست بررسی می‌شود تا
  // مسیرهایی مثل `/news/category/:slug?q=foo` هم noindex شوند.
  const searchPage = isSearchResultPath(url)
  const robotsContent = privatePage
    ? 'noindex, nofollow'
    : gonePage || missingPage || result.noindex || searchPage
      ? 'noindex, follow'
      : 'index, follow, max-image-preview:large'

  const tags = [
    ...(preloadImage
      ? [
          `<link rel="preload" as="image" href="${escapeHtml(preloadImage)}"${coverAttrs} fetchpriority="high">`,
        ]
      : []),
    ...(canonical ? [`<link rel="canonical" href="${escapeHtml(canonical)}">`] : []),
    ...alternates.map(
      (alternate) =>
        `<link rel="alternate" hreflang="${escapeHtml(alternate.hreflang)}" href="${escapeHtml(alternate.href)}">`,
    ),
    `<meta name="robots" content="${robotsContent}">`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:type" content="${result.meta.type}">`,
    ...(canonical ? [`<meta property="og:url" content="${escapeHtml(canonical)}">`] : []),
    `<meta property="og:locale" content="${result.locale === 'sv' ? 'sv_SE' : 'fa_IR'}">`,
    ...(otherLocale
      ? [`<meta property="og:locale:alternate" content="${otherLocale === 'sv' ? 'sv_SE' : 'fa_IR'}">`]
      : []),
    `<meta property="og:image" content="${escapeHtml(image)}">`,
    `<meta property="og:image:alt" content="${imageAlt}">`,
    ...(customImage
      ? []
      : [
          `<meta property="og:image:width" content="${DEFAULT_OG_IMAGE_WIDTH}">`,
          `<meta property="og:image:height" content="${DEFAULT_OG_IMAGE_HEIGHT}">`,
        ]),
    `<meta name="twitter:image" content="${escapeHtml(image)}">`,
    `<meta name="twitter:image:alt" content="${imageAlt}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    jsonLd,
  ]

  return tags.filter(Boolean).join('\n    ')
}
