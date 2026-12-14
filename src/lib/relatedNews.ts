import type { ListQuery, NewsItem } from '@/types'

/**
 * خبرهای هم‌دسته برای صفحهٔ جزئیات خبر.
 *
 * چرا: صفحهٔ جزئیات خبر بن‌بست بود — تنها راه بازگشت، «فهرست اخبار» کلی بود و
 * هیچ لینک موضوعی به بقیهٔ اخبار همان دسته نداشت. برای یک سایت خبری کوچک،
 * لینک داخلی موضوعی بزرگ‌ترین اهرم است: هم عمق خزش می‌سازد (ربات از هر خبر به
 * چند خبر تازه می‌رسد) و هم زمان ماندگاری خواننده را بالا می‌برد.
 *
 * بدون API تازه: همان `GET /api/news?category=` که فهرست دسته استفاده می‌کند.
 * چند مورد بیشتر از تعداد لینک گرفته می‌شود تا بعد از حذف خبر جاری هم ۳ تا ۵
 * لینک بماند (نویسنده ممکن است چند خبر هم‌دسته پشت‌سرهم منتشر کند).
 *
 * همان تابع هم در SSR (`lib/ssrPrefetch.ts`) و هم در صفحه صدا زده می‌شود، پس
 * کلید کش دو طرف یکی است: لینک‌ها در HTML اولیه هستند و hydration دوباره
 * درخواست نمی‌دهد.
 */

/** سقف لینک‌های نمایش‌داده‌شده در صفحهٔ خبر. */
export const RELATED_MAX_LINKS = 5
/** حداقل لینکی که هر خبر باید داشته باشد؛ کمتر از این، صفحه بن‌بست است. */
export const RELATED_MIN_LINKS = 3
/** چند خبر گرفته می‌شود تا پس از حذف خبر جاری، سقف بالا پر شود. */
export const RELATED_FETCH_LIMIT = RELATED_MAX_LINKS + 1

/**
 * پارامترهای کوئری خبرهای مرتبط؛ همان شکلی که هوک `useNewsList` می‌سازد.
 * `category` تهی صفحهٔ دسته نمی‌سازد، پس اصلاً در پارامترها نمی‌آید (نه به‌صورت
 * `undefined`) تا کلید کوئری سرور و کلاینت بیت‌به‌بیت یکی باشد.
 */
export function relatedNewsQuery(category?: string | null): ListQuery {
  const params: ListQuery = { limit: RELATED_FETCH_LIMIT }
  if (category) params.category = category
  return params
}

/**
 * حذف خبر جاری از فهرست هم‌دسته و محدودکردن به سقف لینک‌ها.
 *
 * مقایسه با `id` و `slug` هر دو: شناسه منبع حقیقت است، ولی اگر روزی سریالایزر
 * شناسه را عدد/رشته برگرداند، مقایسهٔ slug جلوی لینک به خود صفحه را می‌گیرد
 * (لینک خودارجاع تکراری، هم برای کاربر بد است هم برای خزنده).
 */
export function pickRelatedNews(
  items: NewsItem[] | undefined,
  current: Pick<NewsItem, 'id' | 'slug'>,
  limit = RELATED_MAX_LINKS,
): NewsItem[] {
  if (!items?.length) return []
  return items
    .filter((item) => item.id !== current.id && item.slug !== current.slug)
    .slice(0, limit)
}

/**
 * کوئری «تازه‌ترین اخبار» برای وقتی که دستهٔ خبر کمتر از حد لازم خبر هم‌دسته
 * دارد (سایت تازه یا دستهٔ کم‌جمعیت). همان فهرست عمومی، بدون فیلتر دسته.
 */
export function latestNewsQuery(): ListQuery {
  return { limit: RELATED_FETCH_LIMIT }
}

/** آیا صفحه به فهرست پشتوانهٔ «تازه‌ترین اخبار» نیاز دارد؟ */
export function needsLatestFallback(topical: NewsItem[]): boolean {
  return topical.length < RELATED_MIN_LINKS
}

/**
 * پرکردن کمبود لینک‌های موضوعی از تازه‌ترین خبرهای بقیهٔ دسته‌ها — بدون تکرار
 * خبر جاری و بدون تکرار چیزی که همین حالا در فهرست موضوعی آمده است.
 *
 * چرا: با دستهٔ کم‌جمعیت، «اخبار مرتبط» خالی می‌ماند و صفحه دوباره بن‌بست
 * می‌شود؛ هدف بند «۳–۵ لینک داخلی در هر خبر» است، نه فقط وقتی دسته پر است.
 */
export function pickLatestNews(
  items: NewsItem[] | undefined,
  current: Pick<NewsItem, 'id' | 'slug'>,
  alreadyPicked: NewsItem[],
): NewsItem[] {
  if (!items?.length) return []
  const seen = new Set([String(current.id), current.slug, ...alreadyPicked.map((item) => String(item.id)), ...alreadyPicked.map((item) => item.slug)])
  const fresh = items.filter((item) => !seen.has(String(item.id)) && !seen.has(item.slug))
  return fresh.slice(0, Math.max(0, RELATED_MAX_LINKS - alreadyPicked.length))
}
