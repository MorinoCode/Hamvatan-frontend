import { APP_NAME } from '@/config/brand'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { safeTargetUrl } from '@/lib/url'
import type { Business, Job, NewsItem } from '@/types'

/**
 * سازندهٔ داده ساختاریافته (schema.org / JSON-LD) برای صفحه‌های SSR.
 *
 * قاعده‌ها:
 *   - فقط داده‌ای که واقعاً در صفحه دیده می‌شود؛ فیلد ساختگی (تاریخ ویرایش،
 *     حقوق پارس‌نشده، امتیاز) درج نمی‌شود. `compact` کلیدهای خالی را حذف می‌کند.
 *   - نشانی‌ها مطلق‌اند (همان مبدأ canonical) تا Google بتواند موجودیت را به
 *     صفحه نسبت دهد؛ اگر مبدأ ناشناخته باشد مسیر نسبی می‌ماند.
 *   - `author` و `publisher` هر دو خود سایت‌اند چون این صفحه‌ها را همین سایت
 *     منتشر می‌کند؛ نام منبع اصلی خبر همان‌جا در متن صفحه («منبع: …») می‌آید و
 *     چون نشانی عمومی منبع در API نیست، `isBasedOn` ساخته نمی‌شود.
 */

export type JsonLdNode = {
  '@context': 'https://schema.org'
  '@type': string
  [key: string]: unknown
}

/**
 * نشانی منبع: اگر مسیر هم‌مبدأ باشد (کاور/آپلود خودمان) مطلق می‌شود؛ نشانی
 * بیرونی همان‌طور می‌ماند و هیچ‌وقت بازنویسی نمی‌شود.
 */
function absoluteSourceUrl(value: string, origin: string): string {
  return /^\//.test(value) ? absoluteUrl(origin, value) : value
}

/**
 * اثر اصلی‌ای که این خبر بر اساس آن نوشته شده است.
 *
 * schema.org برای `isBasedOn`/`citation` دامنهٔ `CreativeWork` می‌خواهد، نه
 * رشتهٔ خالی؛ پس یک شئ با `@type: CreativeWork` و `url` مطلق ساخته می‌شود.
 * `name` فقط وقتی می‌آید که ردیف خبر واقعاً نام منبع را داشته باشد
 * (`news_sources.name` → `item.source`)؛ اگر منبع در جدول ثبت نشده باشد
 * فقط همان `url` می‌آید و هیچ نامی حدس زده نمی‌شود.
 */
function sourceWorkNode(item: NewsItem, origin: string): Record<string, unknown> | undefined {
  if (!item.sourceUrl) return undefined
  return compact({
    '@type': 'CreativeWork',
    url: absoluteSourceUrl(item.sourceUrl, origin),
    name: item.source?.trim() || undefined,
  })
}

export interface PageTarget {
  /** مبدأ مطلق، مثل `https://hamvatan.se`؛ خالی یعنی نشانی نسبی. */
  origin: string
  /** مسیر همان صفحه (بدون مبدأ). */
  url: string
}

export interface Crumb {
  name: string
  path: string
}

const LANGUAGE = 'fa-IR'
const COUNTRY = 'SE'

/** ریشهٔ بدون اسلش انتهایی + مسیر با اسلش ابتدایی. */
export function absoluteUrl(origin: string, pathname: string): string {
  const root = String(origin ?? '').replace(/\/+$/, '')
  if (!pathname) return root || '/'
  const suffix = pathname.startsWith('/') ? pathname : `/${pathname}`
  return root ? `${root}${suffix}` : suffix
}

/** تاریخ معتبر → ISO؛ هر چیز دیگر → null (فیلد حذف می‌شود، نه جعل). */
export function isoDateTime(value?: string | null): string | null {
  if (!value) return null
  const at = new Date(value)
  return Number.isNaN(at.getTime()) ? null : at.toISOString()
}

/** حذف بازگشتی کلیدهای خالی تا خروجی JSON-LD فقط دادهٔ واقعی داشته باشد. */
export function compact<T>(value: T): T {
  const cleaned = (input: unknown): unknown => {
    if (Array.isArray(input)) {
      return input.map(cleaned).filter((item) => item !== undefined && item !== null && item !== '')
    }
    if (input && typeof input === 'object' && !(input instanceof Date)) {
      const out: Record<string, unknown> = {}
      for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
        if (raw === undefined || raw === null) continue
        const item = cleaned(raw)
        if (item === undefined || item === null || item === '') continue
        out[key] = item
      }
      return out
    }
    return input
  }
  return cleaned(value) as T
}

// لوگوی ناشر همان نشان برند پروژه (brand-logo.png، ۵۱۲×۵۱۲) است که در public
// سرو می‌شود؛ Google برای publisher.logo تصویر واقعی ۱۱۲px+ می‌خواهد. فاوآیکن
// تب مرورگر (favicon.ico) هم از همین فایل ساخته شده تا نشان سایت یکتا بماند.
export const PUBLISHER_LOGO_PATH = '/brand-logo.png'

function logoNode(origin: string) {
  return {
    '@type': 'ImageObject',
    url: absoluteUrl(origin, PUBLISHER_LOGO_PATH),
    width: 512,
    height: 512,
  }
}

export function publisherNode(origin: string) {
  return compact({
    '@type': 'Organization',
    name: APP_NAME,
    url: absoluteUrl(origin, '/'),
    logo: logoNode(origin),
  })
}

/** `https://host` بدون اسلش انتهایی؛ کلید `@id` موجودیت‌ها از همین ساخته می‌شود. */
function siteRoot(origin: string): string {
  return absoluteUrl(origin, '/').replace(/\/+$/, '')
}

/**
 * مسیر جست‌وجوی واقعی سایت. `q` فقط در فهرست‌ها وجود دارد (نه یک صفحهٔ /search
 * جداگانه)، پس الگوی SearchAction باید همان نشانی‌ای باشد که کاربر واقعاً
 * می‌بیند — وگرنه sitelinks searchbox به صفحه‌ای می‌فرستد که نیست.
 */
export const SITE_SEARCH_PATH = '/news'

/**
 * Organization در صفحهٔ اصلی: موجودیت برند سایت.
 *
 * `@id` ثابت (`#organization`) تا WebSite و publisher خبر/مقاله بتوانند به
 * همان یک موجودیت ارجاع دهند، نه اینکه هر صفحه یک «سازمان» تازه بسازد.
 * فقط فیلدهای واقعی: نام، نشانی، لوگو، توضیح سایت، زبان‌ها و کشور پوشش.
 */
export function organizationNode(origin: string): JsonLdNode {
  const root = siteRoot(origin)
  return compact({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${root}/#organization`,
    name: APP_NAME,
    url: root,
    description: SITE_DESCRIPTION,
    logo: logoNode(origin),
    knowsLanguage: ['fa-IR', 'sv-SE'],
    areaServed: { '@type': 'Country', name: 'Sweden' },
  })
}

/**
 * WebSite + SearchAction در صفحهٔ اصلی.
 *
 * چرا: فقط WebSite با `potentialAction` از نوع SearchAction شانس sitelinks
 * searchbox گوگل را می‌دهد؛ و `q` روی همین سایت واقعاً کار می‌کند (فهرست خبر
 * با `?q=` جست‌وجو می‌شود)، پس این داده ادعای توخالی نیست.
 */
export function websiteNode(origin: string): JsonLdNode {
  const root = siteRoot(origin)
  return compact({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${root}/#website`,
    name: APP_NAME,
    url: root,
    description: SITE_DESCRIPTION,
    inLanguage: LANGUAGE,
    publisher: { '@id': `${root}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: absoluteUrl(origin, `${SITE_SEARCH_PATH}?q={search_term_string}`),
        httpMethod: 'GET',
      },
      'query-input': 'required name=search_term_string',
    },
  })
}

/** یک عضو فهرست: نشانی مطلق صفحه + عنوانی که در همان صفحه دیده می‌شود. */
export interface ItemListEntry {
  url: string
  name?: string
}

/**
 * ItemList برای صفحه‌های فهرست.
 *
 * فقط آیتم‌هایی که واقعاً در همین صفحه رندر شده‌اند (همان ۱۰/۲۰ کارت اول)،
 * با ترتیب نمایش. صفحهٔ فهرست خالی ItemList نمی‌گیرد: فهرست بی‌عضو دادهٔ
 * ساختگی است و گوگل هم آن را نادیده می‌گیرد.
 */
export function itemListNode(
  name: string,
  url: string,
  entries: ItemListEntry[],
): JsonLdNode | null {
  if (!entries.length) return null
  return compact({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    url,
    numberOfItems: entries.length,
    itemListElement: entries.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: entry.url,
      name: entry.name,
    })),
  })
}

/**
 * NewsArticle: شانس دیده‌شدن در Top Stories/Google News.
 * `datePublished` فقط وقتی معتبر است؛ `articleSection` همان دستهٔ نمایش‌داده‌شده.
 */
export function newsArticleNode(
  item: NewsItem,
  target: PageTarget,
  categoryLabel?: string,
  locale: 'fa' | 'sv' = 'fa',
): JsonLdNode {
  const canonical = absoluteUrl(target.origin, target.url)
  const sourceWork = sourceWorkNode(item, target.origin)
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: item.title,
    description: item.excerpt,
    // تصویر فقط وقتی در رکورد ثبت شده باشد؛ عکس ساختگی/لوگو جای تصویر خبر نمی‌آید.
    image: item.image ? absoluteUrl(target.origin, item.image) : undefined,
    datePublished: isoDateTime(item.publishedAt) ?? undefined,
    dateModified: isoDateTime(item.updatedAt) ?? undefined,
    // نسخهٔ سوئدی خبر هم باید زبان خودش را اعلام کند، وگرنه گوگل صفحه را
    // فارسی می‌شناسد و hreflang با JSON-LD ناسازگار می‌شود.
    inLanguage: locale === 'sv' ? 'sv-SE' : LANGUAGE,
    articleSection: categoryLabel,
    // انتساب: این خبر ترجمه/خلاصهٔ یک خبر دیگر است و نشانی خبر اصلی در صفحه
    // («منبع: …») و دیتابیس (`source_url`) هست. `isBasedOn` همان انتساب
    // ماشین‌خوان است و `citation` هم برای ابزارهایی که آن را می‌خوانند؛ هر دو
    // به همان یک CreativeWork اشاره می‌کنند و فقط با نشانی واقعی درج می‌شوند.
    isBasedOn: sourceWork,
    citation: sourceWork,
    url: canonical,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    isAccessibleForFree: true,
    author: publisherNode(target.origin),
    publisher: publisherNode(target.origin),
  }
  return compact(node)
}

/** نگاشت نوع آگهی سایت به employmentType استاندارد Google Jobs. */
const EMPLOYMENT_TYPES: Record<string, string> = {
  'full-time': 'FULL_TIME',
  'part-time': 'PART_TIME',
  internship: 'INTERN',
  temporary: 'TEMPORARY',
}

/** دورهٔ حقوق سایت → unitText استاندارد schema.org. «total» قابل بیان نیست. */
const SALARY_UNITS: Record<string, string> = {
  hour: 'HOUR',
  month: 'MONTH',
  year: 'YEAR',
}

/** baseSalary فقط از مبلغ/ارز/دورهٔ خام دیتابیس؛ «توافقی» مقدار ساخت‌یافته ندارد. */
function baseSalaryNode(job: Job): Record<string, unknown> | undefined {
  const unitText = job.salaryPeriod ? SALARY_UNITS[job.salaryPeriod] : undefined
  if (!unitText) return undefined

  const min = typeof job.salaryMin === 'number' ? job.salaryMin : null
  const max = typeof job.salaryMax === 'number' ? job.salaryMax : null
  if (min === null && max === null) return undefined

  const value: Record<string, unknown> = { '@type': 'QuantitativeValue', unitText }
  if (min !== null && max !== null) {
    value.minValue = min
    value.maxValue = max
  } else {
    value.value = min ?? max
  }

  return {
    '@type': 'MonetaryAmount',
    currency: job.salaryCurrency ?? 'SEK',
    value,
  }
}

/**
 * JobPosting: کانال رایگان Google Jobs.
 * مقادیر اجباری Google از خود رکورد می‌آیند: title، description، datePosted،
 * hiringOrganization.name و jobLocation (یا jobLocationType برای دورکاری).
 * `validThrough` از expires_at و `baseSalary` از مبلغ/دورهٔ خام ثبت می‌شود؛
 * اگر آگهی حقوق توافقی یا مهلت نداشته باشد این دو حذف می‌شوند، نه جعل.
 */
export function jobPostingNode(job: Job, target: PageTarget, cityLabel?: string): JsonLdNode {
  const canonical = absoluteUrl(target.origin, target.url)
  const remote = job.type === 'remote'
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: job.description ?? job.summary,
    // شناسهٔ پایدار آگهی؛ بدون آن Google Jobs ممکن است آگهی‌های هم‌نام/تکراری
    // را یکی کند. خودِ id کافی است (slug عوض می‌شود، id نه).
    identifier: {
      '@type': 'PropertyValue',
      name: 'Hamvatan.se job id',
      value: String(job.id),
    },
    datePosted: isoDateTime(job.publishedAt) ?? undefined,
    validThrough: isoDateTime(job.expiresAt) ?? undefined,
    employmentType: EMPLOYMENT_TYPES[job.type],
    hiringOrganization: compact({
      '@type': 'Organization',
      name: job.company,
      logo: job.companyLogoUrl
        ? { '@type': 'ImageObject', url: absoluteUrl(target.origin, job.companyLogoUrl) }
        : undefined,
    }),
    jobLocation: cityLabel
      ? {
          '@type': 'Place',
          address: {
            '@type': 'PostalAddress',
            addressLocality: cityLabel,
            addressCountry: COUNTRY,
          },
        }
      : undefined,
    jobLocationType: remote ? 'TELECOMMUTE' : undefined,
    applicantLocationRequirements: remote ? { '@type': 'Country', name: 'Sweden' } : undefined,
    baseSalary: baseSalaryNode(job),
    inLanguage: LANGUAGE,
    url: canonical,
    // directApply عمداً نمی‌آید: درخواست در این سایت ثبت نمی‌شود؛ دکمهٔ صفحهٔ
    // آگهی به سایت کارفرما (applyUrl) یا ایمیل (contactEmail) می‌رود. اعلام
    // directApply: true وقتی مسیر درخواست بیرونی است نقض سیاست Google Jobs است.
    // اگر روزی فرم درخواست داخلی ساخته شد، آن‌وقت true اضافه شود همراه تست.
  }
  return compact(node)
}

/** LocalBusiness: نمایش محلی برای پروفایل کسب‌وکار (تماس فقط اگر عمومی است). */
export function localBusinessNode(business: Business, target: PageTarget): JsonLdNode {
  const canonical = absoluteUrl(target.origin, target.url)
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': canonical,
    name: business.name,
    description: (business.description ?? []).join('\n\n') || business.tagline,
    url: canonical,
    image: business.logoUrl ? absoluteUrl(target.origin, business.logoUrl) : undefined,
    address: {
      '@type': 'PostalAddress',
      addressLocality: business.cityLabel,
      addressCountry: COUNTRY,
    },
    email: business.contactEmail,
    telephone: business.contactPhone,
    sameAs: safeTargetUrl(business.websiteUrl) ? [business.websiteUrl as string] : undefined,
  }
  return compact(node)
}

/** BreadcrumbList هم‌تراز با سلسله‌مراتب واقعی: خانه → بخش → صفحه. */
export function breadcrumbNode(crumbs: Crumb[], origin: string): JsonLdNode {
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(origin, crumb.path),
    })),
  }
  return compact(node)
}
