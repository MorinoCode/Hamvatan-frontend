/**
 * فید Atom اخبار — کانال توزیع (aggregator، ربات تلگرام، خبرنامه) و مکمل hreflang.
 *
 * چرا Atom و نه RSS 2.0: Atom هر جا تاریخ ISO و شناسهٔ پایدار می‌خواهد همان چیزی
 * را دارد که سایت از قبل تولید می‌کند (`<id>` مطلق، `<published>`/`<updated>`
 * RFC3339) و `xml:lang` روی خود feed/entry زبان را صریح می‌کند — بدون تاریخ
 * RFC822 و بدون `guid` مبهم.
 *
 * قاعدهٔ زبان همان قاعدهٔ سایت است: هر خبر یک ورودی فارسی دارد و اگر ترجمهٔ
 * کامل سوئدی داشته باشد (`titleSv` + `excerptSv`، که API عمومی فقط در همین
 * حالت می‌فرستد) یک ورودی سوئدی جدا با لینک‌های متقابل `hreflang` هم می‌آید.
 * شناسهٔ هر ورودی همان نشانی canonical خودش است، پس ورودی‌ها بین بازسازی‌های
 * فید پایدار می‌مانند و خواننده‌ها تکرار نمی‌بینند.
 *
 * ماژول خالص و بدون وابستگی است تا هم `server/origin.mjs` و هم تست‌ها از آن
 * استفاده کنند (مثل `server/sitemap.mjs`).
 */

import { escapeXml } from './sitemap.mjs'

/** تاریخ معتبر → ISO؛ هر چیز دیگر → null (ورودی بی‌تاریخ ساخته نمی‌شود). */
function isoDate(value) {
  if (!value) return null
  const at = new Date(value)
  return Number.isNaN(at.getTime()) ? null : at.toISOString()
}

/** نشانی خبر در سایت؛ همان قاعدهٔ `newsDetailPath` در `src/lib/newsLocale.ts`. */
function detailPath(slug, locale = 'fa') {
  const base = `/news/${encodeURIComponent(slug)}`
  return locale === 'sv' ? `${base}/sv` : base
}

/**
 * لینک‌های ورودی. خواننده‌ها اولین `rel="alternate"` را نشانی ورودی می‌گیرند،
 * پس زبان خودِ ورودی اول می‌آید و زبان دیگر (اگر ترجمه هست) بعد از آن.
 */
function alternateLinks(origin, slug, ownLocale, hasSwedish) {
  const order = ownLocale === 'sv' ? ['sv', 'fa'] : ['fa', 'sv']
  return order
    .filter((locale) => locale === ownLocale || hasSwedish)
    .map(
      (locale) =>
        `<link rel="alternate" type="text/html" hreflang="${locale}" href="${escapeXml(`${origin}${detailPath(slug, locale)}`)}"/>`,
    )
}

/**
 * فید Atom کامل.
 *
 * @param {object} input
 * @param {string} input.origin مبدأ عمومی سایت (بدون اسلش انتهایی)، مثل https://hamvatan.se
 * @param {Array<object>} input.items آیتم‌های `GET /api/news` (جدیدترین اول)
 * @param {number} [input.limit] حداکثر تعداد خبر (هر خبر حداکثر دو ورودی دارد)
 * @param {string} input.title عنوان feed
 * @param {string} input.subtitle توضیح feed
 * @param {string} [input.newsPath] مسیر فهرست اخبار برای لینک alternate
 * @param {Date} [input.now] زمان فعلی؛ فقط برای feed بدون ورودی تازه
 */
export function renderAtomFeed({
  origin,
  items,
  limit = 50,
  title,
  subtitle,
  newsPath = '/news',
  now = new Date(),
}) {
  const root = String(origin ?? '').replace(/\/+$/, '')
  const source = (Array.isArray(items) ? items : []).slice(0, Math.max(0, limit))

  const entries = []
  const seen = new Set()

  for (const item of source) {
    const slug = typeof item?.slug === 'string' ? item.slug.trim() : ''
    const itemTitle = typeof item?.title === 'string' ? item.title.trim() : ''
    const published = isoDate(item?.publishedAt)
    // ورودی بی‌شناسه/بی‌تاریخ خواننده را خراب می‌کند؛ بی‌صدا کنار گذاشته می‌شود.
    if (!slug || !itemTitle || !published) continue

    const summary = typeof item?.excerpt === 'string' ? item.excerpt.trim() : ''
    const category = typeof item?.category === 'string' ? item.category.trim() : ''
    const titleSv = typeof item?.titleSv === 'string' ? item.titleSv.trim() : ''
    const excerptSv = typeof item?.excerptSv === 'string' ? item.excerptSv.trim() : ''
    const bodySv = Array.isArray(item?.bodySv) ? item.bodySv : []
    // «کامل» یعنی هر سه فیلد سوئدی؛ فید باید همان صفحه‌هایی را اعلام کند که
    // واقعاً وجود دارند (بدون متن سوئدی، /sv به فارسی می‌رود).
    const hasSwedish = titleSv.length > 0 && excerptSv.length > 0 && bodySv.length > 0

    const variants = [{ locale: 'fa', title: itemTitle, summary }]
    if (hasSwedish) variants.push({ locale: 'sv', title: titleSv, summary: excerptSv })

    for (const variant of variants) {
      const id = `${root}${detailPath(slug, variant.locale)}`
      if (seen.has(id)) continue
      seen.add(id)

      entries.push([
        `  <entry xml:lang="${variant.locale}">`,
        `    <id>${escapeXml(id)}</id>`,
        `    <title type="text">${escapeXml(variant.title)}</title>`,
        ...alternateLinks(root, slug, variant.locale, hasSwedish).map((link) => `    ${link}`),
        `    <published>${published}</published>`,
        `    <updated>${published}</updated>`,
        ...(variant.summary ? [`    <summary type="text">${escapeXml(variant.summary)}</summary>`] : []),
        ...(category ? [`    <category term="${escapeXml(category)}"/>`] : []),
        '  </entry>',
      ].join('\n'))
    }
  }

  // `<updated>` فید باید تازه‌ترین تغییر باشد؛ بدون ورودی، زمان ساخت.
  const newest = entries.length
    ? source
        .map((item) => isoDate(item?.publishedAt))
        .filter(Boolean)
        .sort()
        .at(-1)
    : null
  const updated = newest ?? now.toISOString()

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="fa">',
    `  <id>${escapeXml(`${root}/`)}</id>`,
    `  <title type="text">${escapeXml(title)}</title>`,
    `  <subtitle type="text">${escapeXml(subtitle)}</subtitle>`,
    `  <updated>${updated}</updated>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(`${root}/feed.xml`)}"/>`,
    `  <link rel="alternate" type="text/html" hreflang="fa" href="${escapeXml(`${root}${newsPath}`)}"/>`,
    '  <author>',
    '    <name>Hamvatan.se</name>',
    `    <uri>${escapeXml(`${root}/`)}</uri>`,
    '  </author>',
    '  <generator uri="https://hamvatan.se/">Hamvatan.se</generator>',
    ...entries,
    '</feed>',
    '',
  ].join('\n')
}
