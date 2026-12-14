import { ROUTES } from '@/config/routes'
import { useDetailPrefetch, type DetailPrefetchHandlers } from '@/hooks/useDetailPrefetch'
import { businessKeys } from '@/hooks/useBusinesses'
import { fetchBusinessItem } from '@/services/businessesService'

interface BusinessDetailPrefetchOptions {
  currentPathname?: string
  enabled?: boolean
}

/**
 * پیش‌واکشی `/businesses/:slug` با هاور/فوکوس (دسکتاپ) یا فشردن کارت (لمس).
 * همان کلید/تابع/سیاست صفحهٔ جزئیات (`useBusinessItem`).
 */
export function useBusinessDetailPrefetch(
  slug: string,
  { currentPathname, enabled }: BusinessDetailPrefetchOptions = {},
): DetailPrefetchHandlers {
  return useDetailPrefetch({
    queryKey: businessKeys.item(slug),
    queryFn: ({ signal }) => fetchBusinessItem(slug, { signal }),
    paths: [ROUTES.businessDetail(slug)],
    currentPathname,
    enabled,
  })
}
