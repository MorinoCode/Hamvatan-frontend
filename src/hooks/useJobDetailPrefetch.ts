import { ROUTES } from '@/config/routes'
import { useDetailPrefetch, type DetailPrefetchHandlers } from '@/hooks/useDetailPrefetch'
import { jobKeys } from '@/hooks/useJobs'
import { fetchJobItem } from '@/services/jobsService'

interface JobDetailPrefetchOptions {
  currentPathname?: string
  enabled?: boolean
}

/**
 * پیش‌واکشی `/jobs/:slug` با هاور/فوکوس (دسکتاپ) یا فشردن کارت (لمس).
 * همان کلید/تابع/سیاست صفحهٔ جزئیات (`useJobItem` + `fetchJobItem`).
 */
export function useJobDetailPrefetch(
  slug: string,
  { currentPathname, enabled }: JobDetailPrefetchOptions = {},
): DetailPrefetchHandlers {
  return useDetailPrefetch({
    queryKey: jobKeys.item(slug),
    queryFn: ({ signal }) => fetchJobItem(slug, { signal }),
    paths: [ROUTES.jobDetail(slug)],
    currentPathname,
    enabled,
  })
}
