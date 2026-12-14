import type { NewsItem } from '@/types'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'

/**
 * تنها سطح دوزبانهٔ سایت: تیتر/چکیدهٔ سوئدی برای خبر.
 *
 * هیچ i18n framework یا locale routing اضافه نشده؛ فقط هر خبر یک نشانی دوم
 * `/news/<slug>/sv` دارد. متن فارسی همیشه مرجع است و نسخهٔ سوئدی اختیاری است.
 *
 * قاعدهٔ «نسخهٔ سوئدی کامل»: `title_sv`، `excerpt_sv` و **متن سوئدی** هر سه
 * باید بعد از trim پر باشند. معیار سرور همین است (سریالایزر و نقشهٔ سایت) و
 * دلیلش ساده است: نسخهٔ /sv بدون متن، تیتر و لید سوئدی روی بدنهٔ فارسی بود،
 * یعنی خوانندهٔ سوئدی وسط صفحه به فارسی می‌رسید — صفحه‌ای که نه برای خواندن
 * خوب است نه برای ایندکس. خبر نیمه‌ترجمه نسخهٔ سوئدی حساب نمی‌شود: هیچ
 * alternate `sv` ساخته نمی‌شود، `/sv` با ۳۰۲ به فارسی می‌رود (نشانی‌ای که
 * محتوای همان زبان را ندارد نباید ۲۰۰ بگیرد) و نقشهٔ سایت یک نشانی دارد.
 */
export type NewsLocale = 'fa' | 'sv'

/** سگمنت ثابت نسخهٔ سوئدی؛ تغییرش یعنی تغییر نشانی ایندکس‌شده. */
export const NEWS_SV_SEGMENT = 'sv'

/** مسیر canonical هر نسخه؛ `slug` کدگذاری می‌شود تا اسلش/فاصله مسیر را نشکند. */
export function newsDetailPath(slug: string, locale: NewsLocale = 'fa'): string {
  const base = `/news/${encodeURIComponent(slug)}`
  return locale === 'sv' ? `${base}/${NEWS_SV_SEGMENT}` : base
}

/** مسیر سوئدی → slug خبر؛ برای بقیهٔ مسیرها `null`. */
export function swedishNewsSlug(pathname: string): string | null {
  const match = /^\/news\/([^/]+)\/sv\/?$/.exec(pathname)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

type NewsCopy = Pick<
  NewsItem,
  'title' | 'titleSv' | 'excerpt' | 'excerptSv' | 'body' | 'bodySv'
>

/**
 * فیلدهای سوئدی بعد از trim؛ `complete` فقط وقتی هر سه پر باشند. `body` هم
 * همان آرایهٔ پاراگراف است تا صفحه و سرور هیچ‌جا دو تعریف از «متن» نداشته
 * باشند (`toNewsItem` بدنه را به پاراگراف می‌شکند).
 */
function swedishFields(item: NewsCopy) {
  const title = item.titleSv?.trim() ?? ''
  const excerpt = item.excerptSv?.trim() ?? ''
  const body = item.bodySv ?? []
  return {
    title,
    excerpt,
    body,
    complete: title.length > 0 && excerpt.length > 0 && body.length > 0,
  }
}

/**
 * عنوان/چکیده/متن نسخهٔ درخواستی. برگشت به فارسی عمدی است: صفحهٔ `/sv` هرگز
 * تیتر یا متن نیمه‌سوئدی نشان نمی‌دهد، حتی وقتی ترجمه ناقص است.
 */
export function newsCopy(
  item: NewsCopy,
  locale: NewsLocale,
): { title: string; excerpt: string; body?: string[]; hasSwedish: boolean } {
  const swedish = swedishFields(item)

  if (locale === 'sv' && swedish.complete) {
    return {
      title: swedish.title,
      excerpt: swedish.excerpt,
      body: swedish.body,
      hasSwedish: true,
    }
  }

  return {
    title: item.title,
    excerpt: item.excerpt?.trim() ?? '',
    body: item.body,
    hasSwedish: swedish.complete,
  }
}

/**
 * نسخه‌های زبانی خبر برای `<link rel="alternate">`. `x-default` به نسخهٔ
 * فارسی می‌رود چون سایت فارسی است و کاربر با زبان ناشناخته باید همان را ببیند.
 *
 * خبر بدون ترجمهٔ کامل نسخهٔ سوئدی ندارد (`/sv` همان فارسی و noindex است)، پس
 * تگ `sv` ساخته نمی‌شود: اعلام alternate برای صفحه‌ای که محتوای همان زبان را
 * ندارد، دو صفحهٔ یکسان را رقیب هم می‌کند. `hreflang`ها یکتا برمی‌گردند.
 */
export function newsAlternates(
  slug: string,
  hasSwedish: boolean,
): Array<{ hreflang: string; path: string }> {
  const fa = newsDetailPath(slug, 'fa')
  return [
    { hreflang: 'fa', path: fa },
    ...(hasSwedish ? [{ hreflang: 'sv', path: newsDetailPath(slug, 'sv') }] : []),
    { hreflang: 'x-default', path: fa },
  ]
}

/**
 * سرصفحهٔ خبر ناموجود/آرشیوشده. سرور همین را با کد ۴۰۴ و بدون canonical
 * می‌فرستد و کلاینت هم در ناوبری داخلی همان را می‌گذارد (بدون canonical).
 */
export const NEWS_NOT_FOUND_HEAD = {
  title: 'خبر پیدا نشد',
  description: 'این خبر وجود ندارد یا آرشیو شده است؛ آخرین خبرها را در فهرست اخبار ببینید.',
} as const

export interface NewsHead {
  title: string
  description: string
  /** زبان واقعی صفحه؛ خبر نیمه‌ترجمه روی مسیر sv هم fa می‌ماند. */
  locale: NewsLocale
  alternates: Array<{ hreflang: string; path: string }>
  /** تصویر کاور همان خبر (نسبی)؛ سرور/کلاینت آن را مطلق می‌کنند. */
  image?: string
  noindex: boolean
}

/**
 * متن سرصفحهٔ خبر از یک منبع: سرور (`lib/ssrPrefetch.ts`) و کلاینت
 * (`pages/NewsDetailPage`) همین تابع را صدا می‌زنند، پس title/description و
 * تگ‌های og و hreflang نمی‌توانند بین HTML اولیه و ناوبری SPA از هم جدا شوند.
 */
export function newsHead(
  item: NewsCopy & { slug: string; image?: string },
  locale: NewsLocale,
): NewsHead {
  const copy = newsCopy(item, locale)
  return {
    title: copy.title,
    description: copy.excerpt || SITE_DESCRIPTION,
    locale: copy.hasSwedish ? locale : 'fa',
    alternates: newsAlternates(item.slug, copy.hasSwedish),
    // کاور در هر دو نسخهٔ زبانی یکی است؛ خبر بدون تصویر این فیلد را ندارد تا
    // head همان تصویر پیش‌فرض برند (`DEFAULT_OG_IMAGE`) را اعلام کند.
    ...(item.image ? { image: item.image } : {}),
    // `/sv` بدون ترجمهٔ کامل ایندکس نمی‌شود؛ سرور در عمل ۳۰۲ می‌دهد و این پرچم
    // برای مسیرهایی است که بدون ریدایرکت رندر شوند (شبکهٔ ایمنی).
    noindex: locale === 'sv' && !copy.hasSwedish,
  }
}
