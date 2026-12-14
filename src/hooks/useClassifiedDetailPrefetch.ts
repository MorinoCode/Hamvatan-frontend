import { ROUTES } from '@/config/routes'
import { useDetailPrefetch, type DetailPrefetchHandlers } from '@/hooks/useDetailPrefetch'
import { classifiedKeys } from '@/hooks/useClassifieds'
import { fetchClassifiedItem } from '@/services/classifiedsService'

interface ClassifiedDetailPrefetchOptions {
  currentPathname?: string
  enabled?: boolean
}

/**
 * پیش‌واکشی `/classifieds/:slug` با هاور/فوکوس (دسکتاپ) یا فشردن کارت (لمس).
 * همان کلید/تابع/سیاست صفحهٔ جزئیات (`useClassifiedItem`).
 */
export function useClassifiedDetailPrefetch(
  slug: string,
  { currentPathname, enabled }: ClassifiedDetailPrefetchOptions = {},
): DetailPrefetchHandlers {
  return useDetailPrefetch({
    queryKey: classifiedKeys.item(slug),
    queryFn: ({ signal }) => fetchClassifiedItem(slug, { signal }),
    paths: [ROUTES.classifiedDetail(slug)],
    currentPathname,
    enabled,
  })
}
