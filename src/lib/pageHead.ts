import { APP_NAME } from '@/config/brand'
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  SITE_DESCRIPTION,
} from '@/lib/siteCopy'
import type { JsonLdNode } from '@/lib/structuredData'

/**
 * تگ‌های سرصفحهٔ صفحه در مسیر کلاینتی.
 *
 * سرور (server/origin.mjs) همان تگ‌ها را در HTML اولیه می‌گذارد، ولی ناوبری
 * داخل SPA هیچ درخواست HTML جدیدی نمی‌آورد؛ بدون این ماژول canonical و
 * hreflang صفحهٔ قبلی در <head> می‌ماند و به نشانی اشتباه اشاره می‌کند.
 *
 * قاعدهٔ ساده: هر بار کل تگ‌های «مدیریت‌شده» از <head> برداشته و از روی ورودی
 * همین صفحه دوباره ساخته می‌شوند. تنها تگ استاتیک سایت توضیح متاست که مقدار
 * اولیه‌اش نگه داشته و هنگام خروج برگردانده می‌شود.
 */

export type HeadTag =
  | { kind: 'link'; rel: string; href: string; hreflang?: string }
  | { kind: 'meta'; attr: 'name' | 'property'; name: string; content: string }

export interface PageHeadInput {
  title: string
  description: string
  /**
   * مسیر canonical؛ `undefined` یعنی همان مسیر فعلی و `null` یعنی این صفحه
   * اصلاً canonical ندارد (صفحهٔ ۴۰۴ نباید خودش را canonical کند).
   */
  path?: string | null
  /** og:type؛ فهرست/لندینگ `website` و جزئیات `article` یا `profile` است. */
  type?: 'article' | 'profile' | 'website'
  /** زبان صفحه؛ فقط خبر می‌تواند sv باشد. */
  locale?: 'fa' | 'sv'
  /** نسخه‌های زبانی واقعی صفحه (خبر)؛ برای بقیهٔ صفحه‌ها خالی است. */
  alternates?: Array<{ hreflang: string; path: string }>
  /**
   * تصویر منتخب (نسبی یا مطلق)؛ با آن og:image و twitter:image ساخته می‌شود.
   * اگر نباشد، تصویر پیش‌فرض برند (`DEFAULT_OG_IMAGE`) می‌آید.
   */
  image?: string
  noindex?: boolean
  /** مقدار صریح `meta[name="robots"]`؛ برای هم‌خوانی با `server/head.mjs`. */
  robots?: 'index, follow, max-image-preview:large' | 'noindex, follow' | 'noindex, nofollow'
  /** گره‌های JSON-LD برای هم‌گام‌سازی سمت کلاینت با برچسب `data-hv-jsonld="1"`. */
  jsonLd?: JsonLdNode[]
  /** Principle مطلق؛ پیش‌فرض origin مرورگر. */
  origin?: string
  /** referrer-policy برای meta tag؛ برای صفحات حاوی توکن حساس استفاده می‌شود. */
  referrerPolicy?: 'no-referrer' | 'no-referrer-when-downgrade' | 'origin' | 'origin-when-cross-origin' | 'same-origin' | 'strict-origin' | 'strict-origin-when-cross-origin' | 'unsafe-url'
}

const LOCALE_TAG = { fa: 'fa_IR', sv: 'sv_SE' } as const

/**
 * زبان و جهت خود سند (`<html lang dir>`) برای هر زبان صفحه.
 *
 * سرور در `server/origin.mjs` همین قاعده را از `result.locale` اعمال می‌کند
 * و کلاینت در `usePageHead` روی `document.documentElement`؛ اگر این دو از هم
 * جدا شوند، صفحهٔ `/sv` در HTML اولیه sv/ltr و بعد از ناوبری fa/rtl می‌شود
 * (همان تناقضی که hreflang و inLanguage را بی‌اعتبار می‌کند).
 */
export const DOC_LANG = {
  fa: { lang: 'fa', dir: 'rtl' },
  sv: { lang: 'sv', dir: 'ltr' },
} as const

/** زبان/جهت سند برای locale صفحه؛ تنها جای تعریف این قاعده در کلاینت. */
export function docLanguage(locale: 'fa' | 'sv' | undefined): { lang: string; dir: 'rtl' | 'ltr' } {
  return DOC_LANG[locale ?? 'fa']
}

/**
 * پارامترهای صفحه‌بندی که هیچ‌وقت در canonical نمی‌آیند.
 *
 * چرا: فهرست‌ها keyset هستند و `?cursor=` یک نشانهٔ مبهم و گذرا است؛ با هر خبر
 * تازه مقدارش عوض می‌شود. اگر canonical شامل آن باشد، هر صفحهٔ عمیق یک URL
 * ناپایدار و خودارجاع می‌شود — دقیقاً همان چیزی که سیگنال‌های سئو را بین
 * ده‌ها نشانی تکرار می‌کند. به جای حذف صفحه‌ها از ایندکس، همهٔ صفحه‌های یک
 * فهرست به نشانی تمیز همان فهرست اشاره می‌کنند (فیلترهای واقعی مثل `q` و
 * `category` می‌مانند، چون محتوا را عوض می‌کنند).
 */
// `trail` هم بخشی از زنجیرهٔ keyset است (cursorهای صفحه‌های قبل)؛ اگر در
// canonical بماند، هر صفحه canonical یکتای خودش را می‌گیرد.
const PAGINATION_PARAMS = ['cursor', 'trail', 'limit', 'offset', 'page']

/**
 * خلاصهٔ متای توضیح: فاصله‌ها و خط‌های جدید را یکی می‌کند و متن را روی مرز
 * واژه در سقف `maxLength` (پیش‌فرض ۱۶۰ نویسه، همراه «…») می‌برد تا وسط واژه بریده نشود.
 */
export function summarizeDescription(value?: string | null, maxLength = 160): string {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim()
  if (text.length <= maxLength) return text
  const budget = maxLength - 1
  if (text[budget] === ' ') return `${text.slice(0, budget).trimEnd()}…`
  const slice = text.slice(0, budget)
  const boundary = slice.lastIndexOf(' ')
  const cut = boundary > 0 ? slice.slice(0, boundary) : slice
  return `${cut.trimEnd()}…`
}

/**
 * آیا این نشانی صفحهٔ نتیجهٔ جست‌وجو است (`?q=` غیرخالی)؟
 *
 * صفحهٔ نتیجهٔ جست‌وجو صفحهٔ محتوایی نیست: بدنه‌اش همان کارت‌هایی است که در
 * فهرست هست، فقط با یک فیلتر دلخواه که برای هر عبارت و هر ترتیب چند نسخهٔ
 * تقریباً خالی می‌سازد. برخلاف `category` که مجموعهٔ محدود و پایدار است
 * (ایندکس‌پذیر می‌ماند)، `q` بی‌شمار است — عمداً canonical دارد تا صفحه خودش را
 * تکرار نکند، ولی نباید ایندکس شود: `noindex, follow` با حفظ پیوندهای کارت‌ها.
 *
 * قاعده در `server/head.mjs` هم هست و `src/test/listCanonical.test.ts` برابری
 * دو طرف را می‌سنجد؛ یک `q` خالی (یا فقط فاصله) صفحهٔ دیگری نمی‌سازد.
 */
export function isSearchResultPath(path: string): boolean {
  const rawQuery = String(path ?? '').split('#')[0].split('?')[1] ?? ''
  if (!rawQuery) return false
  const q = new URLSearchParams(rawQuery).get('q') ?? ''
  return q.trim().length > 0
}

/**
 * مسیر canonical یک صفحه: بدون پارامترهای صفحه‌بندی، با فیلترهای پایدار
 * مرتب‌شده (ترتیب پارامترها نباید دو canonical بسازد) و بدون اسلش انتهایی.
 *
 * `server/head.mjs` همین الگوریتم را برای HTML اولیه دارد و تست هم‌سانی دو
 * طرف را می‌سنجد؛ این‌جا تنها جای تعریف قاعده در کلاینت است.
 */
export function canonicalPath(path: string): string {
  const [rawPath, rawQuery = ''] = String(path ?? '').split('#')[0].split('?')
  const pathname = rawPath.replace(/\/+$/, '') || '/'
  if (!rawQuery) return pathname

  const kept: Array<[string, string]> = []
  for (const [rawKey, value] of new URLSearchParams(rawQuery)) {
    const key = rawKey.trim()
    if (!key || PAGINATION_PARAMS.includes(key.toLowerCase())) continue
    // پارامتر خالی مثل `?q=` صفحهٔ دیگری نمی‌سازد؛ خود مسیر تمیز کافی است.
    if (!value.trim()) continue
    kept.push([key, value])
  }
  kept.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

  const query = kept
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
  return query ? `${pathname}?${query}` : pathname
}

function absolute(origin: string, path: string): string {
  if (!origin) return path
  try {
    return new URL(path, origin).toString()
  } catch {
    return path
  }
}

/** زبان مقابل از میان alternateها؛ `null` یعنی نسخهٔ زبان دیگری وجود ندارد. */
function otherLocaleTag(
  alternates: Array<{ hreflang: string }>,
  locale: 'fa' | 'sv',
): string | null {
  const other = alternates.find(
    (alternate) => alternate.hreflang !== locale && alternate.hreflang !== 'x-default',
  )
  if (other?.hreflang === 'sv') return LOCALE_TAG.sv
  if (other?.hreflang === 'fa') return LOCALE_TAG.fa
  return null
}

/**
 * تگ‌های head یک صفحه؛ همان مجموعه‌ای که سرور می‌سازد:
 * canonical، alternateهای واقعی، description، og:title/description/type/url/locale
 * و در صورت نیاز robots.
 */
export function pageHeadTags(input: PageHeadInput): HeadTag[] {
  const origin = input.origin ?? (typeof window === 'undefined' ? '' : window.location.origin)
  const currentPath =
    input.path ?? (typeof window === 'undefined' ? '/' : window.location.pathname)
  const canonical = input.path === null ? null : absolute(origin, canonicalPath(currentPath))
  const locale = input.locale ?? 'fa'
  // صفحهٔ `?q=` از خود صفحه یا از نشانی مرورگر تشخیص داده می‌شود؛ فیلتر دسته
  // بدون جست‌وجو ایندکس‌پذیر می‌ماند.
  const searchProbe =
    typeof input.path === 'string'
      ? input.path
      : typeof window === 'undefined'
        ? ''
        : window.location.pathname + window.location.search
  const noindex = input.noindex === true || isSearchResultPath(searchProbe)
  const robotsContent =
    input.robots ??
    (noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large')
  const alternates = (input.alternates ?? []).map((alternate) => ({
    hreflang: alternate.hreflang,
    href: absolute(origin, alternate.path),
  }))
  const otherLocale = otherLocaleTag(input.alternates ?? [], locale)
  // og:image/twitter:image باید مطلق باشند؛ کارت شبکه‌های اجتماعی نشانی نسبی را نمی‌گیرد.
  // کارت اشتراک‌گذاری هیچ‌وقت بی‌تصویر نیست: کاور خبر اگر باشد، وگرنه تصویر برند.
  const customImage = input.image ? absolute(origin, input.image) : null
  const image = customImage ?? absolute(origin, DEFAULT_OG_IMAGE)
  // alt تصویر برند ثابت است؛ برای کاور خبر عنوان همان صفحه بهترین توصیف است.
  const imageAlt = customImage ? input.title : DEFAULT_OG_IMAGE_ALT

  return [
    ...(canonical ? [{ kind: 'link' as const, rel: 'canonical', href: canonical }] : []),
    ...alternates.map<HeadTag>((alternate) => ({
      kind: 'link',
      rel: 'alternate',
      hreflang: alternate.hreflang,
      href: alternate.href,
    })),
    { kind: 'meta', attr: 'name', name: 'description', content: input.description },
    { kind: 'meta', attr: 'property', name: 'og:site_name', content: APP_NAME },
    { kind: 'meta', attr: 'property', name: 'og:title', content: input.title },
    { kind: 'meta', attr: 'property', name: 'og:description', content: input.description },
    { kind: 'meta', attr: 'property', name: 'og:type', content: input.type ?? 'article' },
    ...(canonical
      ? [{ kind: 'meta' as const, attr: 'property' as const, name: 'og:url', content: canonical }]
      : []),
    { kind: 'meta', attr: 'property', name: 'og:locale', content: LOCALE_TAG[locale] },
    ...(otherLocale
      ? [
          {
            kind: 'meta' as const,
            attr: 'property' as const,
            name: 'og:locale:alternate',
            content: otherLocale,
          },
        ]
      : []),
    { kind: 'meta', attr: 'property', name: 'og:image', content: image },
    { kind: 'meta', attr: 'property', name: 'og:image:alt', content: imageAlt },
    // ابعاد فقط برای تصویر پیش‌فرض اعلام می‌شود؛ ابعاد کاور خبر را نمی‌دانیم.
    ...(customImage
      ? []
      : [
          {
            kind: 'meta' as const,
            attr: 'property' as const,
            name: 'og:image:width',
            content: String(DEFAULT_OG_IMAGE_WIDTH),
          },
          {
            kind: 'meta' as const,
            attr: 'property' as const,
            name: 'og:image:height',
            content: String(DEFAULT_OG_IMAGE_HEIGHT),
          },
        ]),
    { kind: 'meta', attr: 'name', name: 'twitter:image', content: image },
    { kind: 'meta', attr: 'name', name: 'twitter:image:alt', content: imageAlt },
    // تصویر همیشه هست (پیش‌فرض یا کاور)، پس همیشه کارت بزرگ.
    { kind: 'meta', attr: 'name', name: 'twitter:card', content: 'summary_large_image' },
    { kind: 'meta', attr: 'name', name: 'robots', content: robotsContent },
    ...(input.referrerPolicy
      ? [
          {
            kind: 'meta' as const,
            attr: 'name' as const,
            name: 'referrer',
            content: input.referrerPolicy,
          },
        ]
      : []),
  ]
}

/** تگ‌هایی که این ماژول جایگزینشان می‌شود (مثل سرور، هر تگ یک نسخه). */
const MANAGED_SELECTOR = [
  'link[rel="canonical"]',
  'link[rel="alternate"][hreflang]',
  'meta[name="description"]',
  'meta[property^="og:"]',
  'meta[name="robots"]',
  'meta[name="referrer"]',
  'meta[name^="twitter:"]',
].join(',')

const MARK_ATTRIBUTE = 'data-seo-head'
const JSONLD_ATTRIBUTE = 'data-hv-jsonld'
const JSONLD_SELECTOR = `script[type="application/ld+json"][${JSONLD_ATTRIBUTE}="1"]`

const JSONLD_ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
}

function serializeClientJsonLd(node: JsonLdNode): string {
  return JSON.stringify(node).replace(
    /[<>&\u2028\u2029]/g,
    (character) => JSONLD_ESCAPES[character],
  )
}

/**
 * هم‌گام‌سازی JSON-LD کلاینتی بدون حذف یا تکرار اسکریپت‌های SSR در hydration اولیه.
 * فقط تگ‌هایی که با `data-hv-jsonld="1"` ساخته شده‌اند مدیریت و پاک‌سازی می‌شوند.
 */
export function setPageJsonLd(nodes?: JsonLdNode[]): void {
  if (typeof document === 'undefined') return
  const head = document.head

  for (const element of head.querySelectorAll(JSONLD_SELECTOR)) element.remove()
  if (!nodes?.length) return

  const existingSsr = new Set(
    Array.from(
      head.querySelectorAll(`script[type="application/ld+json"]:not([${JSONLD_ATTRIBUTE}])`),
    ).map((element) => element.textContent ?? ''),
  )

  for (const node of nodes) {
    const serialized = serializeClientJsonLd(node)
    if (existingSsr.has(serialized)) continue
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute(JSONLD_ATTRIBUTE, '1')
    script.textContent = serialized
    head.appendChild(script)
  }
}

export function resetPageJsonLd(): void {
  if (typeof document === 'undefined') return
  for (const element of document.head.querySelectorAll(JSONLD_SELECTOR)) element.remove()
}

/** تگ‌های صفحه را در <head> جایگزین می‌کند؛ تکراری نمی‌سازد. */
export function setPageHead(tags: HeadTag[]): void {
  if (typeof document === 'undefined') return
  const head = document.head

  for (const element of head.querySelectorAll(MANAGED_SELECTOR)) element.remove()

  for (const tag of tags) {
    const element = document.createElement(tag.kind)
    if (tag.kind === 'link') {
      element.setAttribute('rel', tag.rel)
      if (tag.hreflang) element.setAttribute('hreflang', tag.hreflang)
      element.setAttribute('href', tag.href)
    } else {
      element.setAttribute(tag.attr, tag.name)
      element.setAttribute('content', tag.content)
    }
    element.setAttribute(MARK_ATTRIBUTE, '')
    head.appendChild(element)
  }
}

/**
 * خروج از صفحهٔ جزئیات: تگ‌های ما برداشته و توضیح پیش‌فرض سایت برمی‌گردد.
 * مقدار پیش‌فرض ثابت است (همان متن index.html)، پس نیازی به نگه‌داشتن نسخهٔ
 * قبلی نیست؛ روی صفحهٔ SSRشده هم توضیح همان خبر باقی نمی‌ماند.
 */
export function resetPageHead(): void {
  if (typeof document === 'undefined') return
  const head = document.head
  for (const element of head.querySelectorAll(`[${MARK_ATTRIBUTE}]`)) element.remove()

  // توضیح پیش‌فرض سایت؛ اگر set صفحهٔ قبلی آن را برداشته باشد دوباره ساخته می‌شود.
  let description = head.querySelector('meta[name="description"]')
  if (!description) {
    description = document.createElement('meta')
    description.setAttribute('name', 'description')
    head.appendChild(description)
  }
  description.setAttribute('content', SITE_DESCRIPTION)
}
