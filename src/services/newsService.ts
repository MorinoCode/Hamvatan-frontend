import type { CursorPage, ListQuery, NewsItem } from '@/types'
import { apiClient, type RequestOptions } from '@/services/apiClient'

// GET /news?category=&limit=&cursor= → { items, limit, hasMore, nextCursor }
// فهرست‌ها keyset هستند؛ offset پذیرفته نمی‌شود (۴۲۲).
export function fetchNews(
  { category, limit, cursor, q }: ListQuery = {},
  { signal }: RequestOptions = {},
): Promise<CursorPage<NewsItem>> {
  return apiClient.get<CursorPage<NewsItem>>('/news', {
    params: { category, limit, cursor, q },
    signal,
  })
}

export function fetchNewsItem(slug: string, { signal }: RequestOptions = {}): Promise<NewsItem> {
  return apiClient.get<NewsItem>(`/news/${encodeURIComponent(slug)}`, { signal })
}

/** دستهٔ خبری با نام نمایشی؛ همان شکلی که آرشیو و نقشهٔ سایت لازم دارند. */
export interface NewsCategory {
  slug: string
  name: string
}

/**
 * دسته‌های خبری ایندکس‌پذیر، از بخش دادهٔ نقشهٔ سایت
 * (`GET /api/sitemap/news-categories`).
 *
 * چرا همین منبع و نه یک endpoint تازه: همان کوئری دقیقاً همان مجموعه‌ای است
 * که `news-categories.xml` منتشر می‌کند (دستهٔ فعال با حداقل یک خبر
 * منتشرشده). sitemap و آرشیو با یک منبع یکی می‌مانند: هر URL نقشه حتماً صفحهٔ
 * ۲۰۰ دارد و دستهٔ بی‌خبر در هیچ‌کدام نیست. نام نمایشی هم از دیتابیس می‌آید،
 * نه از فهرست ثابت.
 */
export function fetchNewsCategories({ signal }: RequestOptions = {}): Promise<NewsCategory[]> {
  return apiClient
    .get<{ items: Array<{ slug: string; name?: string | null }> }>('/sitemap/news-categories', { signal })
    .then(({ items }) =>
      items
        .filter((item): item is { slug: string; name: string } => Boolean(item.name))
        .map((item) => ({ slug: item.slug, name: item.name })),
    )
}
