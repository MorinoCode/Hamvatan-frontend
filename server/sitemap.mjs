/**
 * ساخت XML نقشهٔ سایت (`sitemap.xml`) و `robots.txt` برای سرور production.
 *
 * ماژول مستقل و بدون وابستگی است تا هم `server/origin.mjs` از آن استفاده کند و
 * هم با `node --test` جداگانه تست شود. اینجا فقط رشته/XML ساخته می‌شود؛ گرفتن
 * داده از API کار سرور است.
 *
 * قاعده‌ها (مطابق استاندارد sitemaps.org):
 *   - فقط نشانی canonical: صفحه‌های جزئیات و صفحه‌های فهرست پایه. صفحه‌های
 *     `?cursor=`/`?limit=`/`?q=` در نقشه نمی‌آیند (تکرار محتوا و بی‌پایان‌اند).
 *   - `lastmod` فقط وقتی مقدار واقعی و معتبر داریم؛ تاریخ ساختگی درج نمی‌شود.
 *   - هر فایل حداکثر ۵۰٬۰۰۰ نشانی/۵۰MB؛ سقف واقعی در API اعمال می‌شود و اینجا
 *     فایل نقشهٔ سایت ایندکس، بخش‌ها را جدا نگه می‌دارد تا با رشد سایت هم
 *     اندازهٔ هر فایل کنترل‌شده بماند.
 */

export const SITEMAP_SECTIONS = [
  'news',
  'news-categories',
  'jobs',
  'job-categories',
  'job-cities',
  'classifieds',
  'classified-categories',
  'businesses',
  'business-categories',
  'business-cities',
]

/** فایل‌های فرزند که `sitemap.xml` به آن‌ها اشاره می‌کند. */
export const SITEMAP_FILES = ['pages', ...SITEMAP_SECTIONS]

/**
 * صفحه‌های ثابت عمومی؛ صفحه‌های ورود/ثبت‌نام/آگهی خصوصی عمداً نیستند.
 *
 * `lastmodFrom` یعنی «تازگی این صفحه از تازه‌ترین آیتم همین بخش می‌آید»؛ سرور
 * همان مقدار را به `lastmod` تبدیل می‌کند. گوگل `changefreq`/`priority` را
 * نادیده می‌گیرد، پس `lastmod` واقعی تنها سیگنال تازگیِ فهرست است. صفحهٔ خانه
 * عمداً `lastmodFrom` ندارد: محتوایش ترکیبی از چند بخش و آگهی تبلیغاتی است و
 * یک تاریخ واحد برایش تاریخ ساختگی می‌شد.
 */
export const STATIC_PAGES = [
  { path: '/', changefreq: 'hourly', priority: '1.0' },
  { path: '/news', changefreq: 'hourly', priority: '0.9', lastmodFrom: 'news' },
  // آرشیو موضوعی خبر اینجا نیست: بخش `news-categories` آن را از دیتابیس
  // می‌گیرد تا دستهٔ تازه منتظر دیپلوی نماند و دستهٔ بی‌خبر (صفحهٔ نازک) وارد
  // نقشه نشود.
  { path: '/jobs', changefreq: 'daily', priority: '0.8', lastmodFrom: 'jobs' },
  { path: '/classifieds', changefreq: 'daily', priority: '0.8', lastmodFrom: 'classifieds' },
  { path: '/businesses', changefreq: 'weekly', priority: '0.7', lastmodFrom: 'businesses' },
  { path: '/advertise', changefreq: 'monthly', priority: '0.3' },
  { path: '/about', changefreq: 'monthly', priority: '0.4' },
  { path: '/support', changefreq: 'monthly', priority: '0.4' },
  { path: '/privacy', changefreq: 'monthly', priority: '0.3' },
  { path: '/terms', changefreq: 'monthly', priority: '0.3' },
]

/** بخش‌هایی که صفحهٔ فهرستشان `lastmod` می‌گیرد — یک منبع با `STATIC_PAGES`. */
export const LIST_PAGE_SECTIONS = [
  ...new Set(STATIC_PAGES.map((page) => page.lastmodFrom).filter(Boolean)),
]

const SECTION_PREFIX = {
  news: '/news',
  'news-categories': '/news/category',
  jobs: '/jobs',
  'job-cities': '/jobs',
  classifieds: '/classifieds',
  businesses: '/businesses',
  'business-cities': '/businesses',
}

// آرشیو دسته‌های شغلی/متفرقه/کسب‌وکار با پارامتر query ساخته می‌شوند.
const QUERY_CATEGORY_PREFIX = {
  'job-categories': '/jobs?category=',
  'classified-categories': '/classifieds?category=',
  'business-categories': '/businesses?category=',
}

// این بخش‌ها slug دو بخشی `city/category` دارند و هر سگمنت جدا کدگذاری می‌شود
// تا `/` ساختاری برای صفحه‌بندی مسیر http بماند.
const COMPOUND_SECTIONS = new Set(['job-cities', 'business-cities'])

// بخش‌هایی که تصویر اصلی/لوگو را در افزونهٔ image sitemap گوگل می‌آورند.
const IMAGE_SECTIONS = new Set(['news', 'classifieds', 'businesses'])

function encodeSectionSlug(kind, slug) {
  if (!COMPOUND_SECTIONS.has(kind)) return encodeURIComponent(slug)
  const parts = slug.split('/')
  if (parts.length !== 2 || parts.some((part) => !part.trim())) return null
  return parts.map((part) => encodeURIComponent(part.trim())).join('/')
}

/** مسیرهای رسانهٔ عمومی که با وجود قرارگیری زیر `/api/` باید برای خزنده‌ها باز بمانند. */
const ROBOTS_ALLOW = [
  '/api/media/news/',
  '/api/media/businesses/',
  '/api/media/classifieds/',
  '/api/media/ads/',
]

/** مسیرهایی که خزنده نباید ببیند: API (به‌جز رسانه‌های عمومی بالا)؛ صفحه‌های `noindex` با متا مسدود می‌شوند. */
const ROBOTS_DISALLOW = ['/api/']

function stripXmlInvalidControl(text) {
  let out = ''
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code !== 0x7f)
    ) {
      out += text[i]
    }
  }
  return out
}

export function escapeXml(value) {
  return stripXmlInvalidControl(String(value))
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/** تاریخ معتبر → ISO؛ هر چیز دیگر → null (lastmod حذف می‌شود). */
export function normalizeLastmod(value) {
  if (!value) return null
  const at = new Date(value)
  return Number.isNaN(at.getTime()) ? null : at.toISOString()
}

function withBase(base) {
  return String(base ?? '').replace(/\/+$/, '')
}

/**
 * تصویر کاور خبر برای افزونهٔ image sitemap گوگل: مسیر هم‌مبدأ آپلود
 * (`/api/media/news/...`) یا نشانی مطلق http(s). هر چیز دیگر نادیده گرفته
 * می‌شود تا XML با نشانی نامعتبر/نسبی به بیرون نرود.
 */
function itemImageLoc(root, value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return null
  if (/^https?:\/\//i.test(raw)) return raw
  if (raw.startsWith('/')) return `${root}${raw}`
  return null
}

/**
 * ورودی‌های فایل `pages`. ورودی دوم نقشهٔ «بخش → تازه‌ترین lastmod» است (خروجی
 * `sectionLatest`). بخش بدون تاریخ معتبر → صفحه بدون `lastmod`؛ تاریخ ساختگی
 * هرگز درج نمی‌شود.
 */
export function staticEntries(base, latestBySection = {}) {
  const root = withBase(base)
  return STATIC_PAGES.map((page) => {
    const entry = {
      loc: `${root}${page.path}`,
      changefreq: page.changefreq,
      priority: page.priority,
    }
    const lastmod = normalizeLastmod(page.lastmodFrom ? latestBySection[page.lastmodFrom] : null)
    if (lastmod) entry.lastmod = lastmod
    return entry
  })
}

/**
 * تازه‌ترین `lastmod` یک بخش؛ ورودی همان خروجی `sectionEntries` است (یا هر
 * ردیف با `lastmod`). مقدار خالی/نامعتبر نادیده گرفته می‌شود و اگر هیچ تاریخ
 * معتبری نباشد `null` برمی‌گردد — نه «همین حالا».
 */
export function sectionLatest(entries) {
  let newest = null
  let newestAt = -Infinity
  for (const entry of Array.isArray(entries) ? entries : []) {
    const lastmod = normalizeLastmod(entry?.lastmod)
    if (!lastmod) continue
    const at = Date.parse(lastmod)
    if (!Number.isFinite(at) || at <= newestAt) continue
    newestAt = at
    newest = lastmod
  }
  return newest
}

/**
 * ردیف‌های API (`{ slug, lastmod }`) → ورودی‌های urlset با نشانی مطلق.
 * slugهای خالی/نامعتبر کنار گذاشته می‌شوند؛ کدگذاری مسیر جلوی XML شکسته را می‌گیرد.
 */
export function sectionEntries(base, kind, items) {
  const queryPrefix = QUERY_CATEGORY_PREFIX[kind]
  const prefix = SECTION_PREFIX[kind]
  if (!queryPrefix && !prefix) throw new Error(`بخش نقشهٔ سایت ناشناخته است: ${kind}`)
  if (!Array.isArray(items)) return []

  const root = withBase(base)
  const seen = new Set()
  const entries = []

  for (const item of items) {
    const slug = typeof item?.slug === 'string' ? item.slug.trim() : ''
    if (!slug) continue
    let loc
    if (queryPrefix) {
      loc = `${root}${queryPrefix}${encodeURIComponent(slug)}`
    } else {
      const encoded = encodeSectionSlug(kind, slug)
      if (!encoded) continue
      loc = `${root}${prefix}/${encoded}`
    }
    if (seen.has(loc)) continue
    seen.add(loc)
    const lastmod = normalizeLastmod(item.lastmod)
    const image = IMAGE_SECTIONS.has(kind) ? itemImageLoc(root, item.image) : null
    const images = image ? [image] : undefined

    // خبری که تیتر سوئدی دارد دو نشانی (fa و /sv) دارد؛ هر دو با `xhtml:link`
    // متقابل به هم اشاره می‌کنند. خبر بدون ترجمه مثل قبل یک نشانی دارد.
    if (kind === 'news' && item.swedish === true) {
      const svLoc = `${loc}/sv`
      const alternates = [
        { hreflang: 'fa', href: loc },
        { hreflang: 'sv', href: svLoc },
        { hreflang: 'x-default', href: loc },
      ]
      // تصویر در هر دو نسخهٔ زبانی تکرار می‌شود: همان کاور برای هر دو نشانی.
      entries.push(
        { loc, lastmod, alternates, images },
        { loc: svLoc, lastmod, alternates, images },
      )
      seen.add(svLoc)
      continue
    }

    entries.push({ loc, lastmod, images })
  }

  return entries
}

function renderEntry(entry, { changefreq = false, priority = false } = {}) {
  const lines = [`    <loc>${escapeXml(entry.loc)}</loc>`]
  if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`)
  if (changefreq && entry.changefreq) lines.push(`    <changefreq>${entry.changefreq}</changefreq>`)
  if (priority && entry.priority) lines.push(`    <priority>${entry.priority}</priority>`)
  // افزونهٔ image sitemap: هر تصویر یک <image:image> با نشانی مطلق.
  for (const image of Array.isArray(entry.images) ? entry.images : []) {
    if (!image) continue
    lines.push(`    <image:image>\n      <image:loc>${escapeXml(image)}</image:loc>\n    </image:image>`)
  }
  // Google دو نسخهٔ زبانی را از همین تکرارها می‌شناسد؛ باید در هر دو ورودی باشد.
  for (const alternate of Array.isArray(entry.alternates) ? entry.alternates : []) {
    if (!alternate?.hreflang || !alternate?.href) continue
    lines.push(
      `    <xhtml:link rel="alternate" hreflang="${escapeXml(alternate.hreflang)}" href="${escapeXml(alternate.href)}"/>`,
    )
  }
  return `  <url>\n${lines.join('\n')}\n  </url>`
}

/** `<urlset>` استاندارد؛ ورودی بدون loc نادیده گرفته می‌شود. */
export function renderUrlset(entries) {
  const list = (Array.isArray(entries) ? entries : []).filter((entry) => entry?.loc)
  const body = list
    .map((entry) => renderEntry(entry, { changefreq: true, priority: true }))
    .join('\n')
  // فضای نام xhtml فقط وقتی لازم است که ورودی دوزبانی وجود داشته باشد؛ بدون
  // آن XML سادهٔ قبلی دست‌نخورده می‌ماند.
  const hasAlternates = list.some((entry) => Array.isArray(entry.alternates) && entry.alternates.length)
  const hasImages = list.some((entry) => Array.isArray(entry.images) && entry.images.length)
  // هر فضای نام فقط وقتی اعلام می‌شود که واقعاً در همان فایل استفاده شود.
  const namespaces = ['xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"']
  if (hasAlternates) namespaces.push('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
  if (hasImages) namespaces.push('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"')
  const urlsetOpen = `<urlset ${namespaces.join(' ')}>`

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    urlsetOpen,
    body,
    '</urlset>',
    '',
  ]
    .filter((line) => line !== '')
    .join('\n')
}

/** `<sitemapindex>` فایل‌های فرزند. */
export function renderSitemapIndex(entries) {
  const body = (Array.isArray(entries) ? entries : [])
    .filter((entry) => entry?.loc)
    .map((entry) => {
      const lastmod = normalizeLastmod(entry.lastmod ?? entry.latest)
      return (
        `  <sitemap>\n    <loc>${escapeXml(entry.loc)}</loc>` +
        (lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : '') +
        '\n  </sitemap>'
      )
    })
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    body,
    '</sitemapindex>',
    '',
  ]
    .filter((line) => line !== '')
    .join('\n')
}

/** `robots.txt` با نشانی مطلق نقشهٔ سایت (خزنده نشانی نسبی را دنبال نمی‌کند). */
export function robotsTxt(base) {
  const root = withBase(base)
  return [
    'User-agent: *',
    'Allow: /',
    ...ROBOTS_ALLOW.map((path) => `Allow: ${path}`),
    ...ROBOTS_DISALLOW.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${root}/sitemap.xml`,
    '',
  ].join('\n')
}
