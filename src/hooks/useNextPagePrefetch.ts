import { useEffect, useRef } from 'react'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'

interface NextPageTarget {
  queryKey: QueryKey
  queryFn: (context: { signal: AbortSignal }) => Promise<unknown>
}

/**
 * صفحهٔ بعدی فهرست keyset را پیش از کلیک کاربر در کش آماده می‌کند.
 *
 * `nextCursor` همان چیزی است که سرور در پاسخ صفحهٔ فعلی می‌دهد؛ وقتی مقدار دارد،
 * همان درخواست صفحهٔ بعد در پس‌زمینه (بعد از رندر) فرستاده می‌شود. کلیک «بعدی»
 * بعد از آن از کش پاسخ می‌گیرد و با keepPreviousData هیچ لحظهٔ خالی/پرش
 * چیدمان ندارد.
 *
 * - وابستگی effect «کلید صفحهٔ بعد» است، نه فقط رشتهٔ cursor: با عوض شدن دسته
 *   (حتی وقتی cursor مثل هم است) کلید تازه است و باید prefetch شود. صفحهٔ کش‌شده
 *   (مثلاً برگشت به دستهٔ قبلی) هم همین‌طور prefetch می‌شود.
 * - درخواست فقط وقتی دادهٔ صفحهٔ فعلی پایدار است (`enabled`) فرستاده می‌شود؛
 *   وگرنه هر صفحهٔ در حال بارگذاری، صفحهٔ بعدی خودش را هم prefetch می‌کرد.
 * - اگر همان کلید در کش باشد یا درخواستش در جریان باشد، دوباره فرستاده نمی‌شود
 *   (dedupe خود react-query)؛ پس رندر دوباره شبکه را تکرار نمی‌کند.
 * - `build` فقط داخل effect صدا زده می‌شود و با ref تازه نگه داشته می‌شود تا
 *   تابع inline در هر رندر، effect را از نو اجرا نکند.
 */
export function useNextPagePrefetch(
  nextCursor: string | null | undefined,
  build: (cursor: string) => NextPageTarget,
  enabled = true,
): void {
  const queryClient = useQueryClient()
  // کلید همین حالا ساخته می‌شود تا هش پایدارش وابستگی effect باشد.
  const target = nextCursor ? build(nextCursor) : null
  const targetKeyHash = target ? JSON.stringify(target.queryKey) : ''
  const targetRef = useRef(target)

  // `target` هر رندر شیء تازه است؛ فقط در effect نگه داشته می‌شود تا prefetch
  // به تغییر هویت شیء وابسته نباشد.
  useEffect(() => {
    targetRef.current = target
  })

  useEffect(() => {
    if (!enabled || !targetRef.current) return
    const { queryKey, queryFn } = targetRef.current
    if (queryClient.getQueryData(queryKey)) return
    void queryClient.prefetchQuery({ queryKey, queryFn })
  }, [enabled, targetKeyHash, queryClient])
}
