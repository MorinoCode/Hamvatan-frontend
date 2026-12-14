import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchNews, fetchNewsCategories, fetchNewsItem } from '@/services/newsService'
import type { ListQuery } from '@/types'

// کلیدهای کوئری متمرکز: کنار هم بودنشان کش و invalidate را قابل پیش‌بینی می‌کند
export const newsKeys = {
  all: ['news'] as const,
  list: (params: ListQuery) => ['news', 'list', params] as const,
  item: (slug: string) => ['news', 'item', slug] as const,
  /** دسته‌های ایندکس‌پذیر (از بخش نقشهٔ سایت)؛ کلید مشترک SSR/کلاینت. */
  categories: () => ['news', 'categories'] as const,
}

/** برچسب آرشیو و فهرست دسته‌ها از دیتابیس؛ همان کلیدی که SSR پیش‌واکشی می‌کند. */
export function useNewsCategories() {
  return useQuery({
    queryKey: newsKeys.categories(),
    queryFn: ({ signal }) => fetchNewsCategories({ signal }),
    staleTime: 5 * 60 * 1000,
  })
}

export function useNewsList(params: ListQuery = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: newsKeys.list(params),
    // signal از React Query می‌آید: با تغییر دسته/صفحه، درخواست قبلی قطع می‌شود
    // تا پاسخ دیررس بی‌فایده ادامه پیدا نکند.
    queryFn: ({ signal }) => fetchNews(params, { signal }),
    // تغییر صفحه/دسته فهرست را خالی نمی‌کند: تا رسیدن پاسخ تازه، همان کارت‌های
    // قبلی با isPlaceholderData می‌مانند (بدون پرش چیدمان).
    placeholderData: keepPreviousData,
    // صفحهٔ خبر تا رسیدن خود خبر نمی‌داند کدام دسته را بخواهد؛ تا آن لحظه
    // کوئری «اخبار مرتبط» نباید درخواست بفرستد.
    enabled: options.enabled ?? true,
  })
}

export function useNewsItem(slug: string | undefined) {
  return useQuery({
    queryKey: newsKeys.item(slug ?? ''),
    queryFn: ({ signal }) => {
      if (!slug) throw new Error('نشانی خبر مشخص نیست')
      return fetchNewsItem(slug, { signal })
    },
    enabled: Boolean(slug),
  })
}
