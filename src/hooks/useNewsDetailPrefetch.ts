import { ROUTES } from '@/config/routes'
import { useDetailPrefetch, type DetailPrefetchHandlers } from '@/hooks/useDetailPrefetch'
import { newsKeys } from '@/hooks/useNews'
import { fetchNewsItem } from '@/services/newsService'

interface NewsDetailPrefetchOptions {
  /** مسیر فعلی؛ کارتی که همین صفحه را نشان می‌دهد پیش‌واکشی لازم ندارد. */
  currentPathname?: string
  /** خاموش‌کردن از سمت والد (مثلاً وقتی پیش‌واکشی با قصد نمی‌خواهیم). */
  enabled?: boolean
}

/**
 * پیش‌واکشی `/news/:slug` با هاور/فوکوس (دسکتاپ) یا فشردن کارت (لمس).
 *
 * کلید `newsKeys.item(slug)`، `fetchNewsItem` و `staleTime` کلاینت همان‌هایی
 * هستند که `useNewsItem` در صفحهٔ جزئیات استفاده می‌کند؛ گاردها و منطق
 * یک‌بار-در-پنجرهٔ-staleTime در `useDetailPrefetch` و
 * `lib/prefetchGuards.ts` مشترک‌اند. خبر نسخهٔ سوئدی هم دارد، پس هر دو مسیر
 * «همین صفحه» حساب می‌شوند.
 */
export function useNewsDetailPrefetch(
  slug: string,
  { currentPathname, enabled }: NewsDetailPrefetchOptions = {},
): DetailPrefetchHandlers {
  return useDetailPrefetch({
    queryKey: newsKeys.item(slug),
    queryFn: ({ signal }) => fetchNewsItem(slug, { signal }),
    paths: [ROUTES.newsDetail(slug), ROUTES.newsDetailSv(slug)],
    currentPathname,
    enabled,
  })
}
