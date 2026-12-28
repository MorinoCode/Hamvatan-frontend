import { useQuery } from '@tanstack/react-query'
import { fetchTaxonomy } from '@/services/taxonomyService'
import { CLASSIFIED_CATEGORIES, JOB_CATEGORIES, BUSINESS_CATEGORIES, CITIES } from '@/constants/categories'

export interface TaxonomyOption {
  slug: string
  label: string
}

/**
 * Hook یکپارچه برای دریافت رده‌بندی‌ها (دسته‌ها و شهرها) از API با fallback به ثوابت استاتیک.
 * برای first paint از ثوابت استفاده می‌شود و پس از بارگذاری API، داده‌های سرور جایگزین می‌شوند.
 */
export function useTaxonomy(kind: 'classifieds' | 'jobs' | 'businesses') {
  const query = useQuery({
    queryKey: ['taxonomy', kind],
    queryFn: () => fetchTaxonomy(kind),
    staleTime: 5 * 60 * 1000,
    select: (data: import('@/services/taxonomyService').RawTaxonomyResponse) => ({
      categories: data.categories.map((c) => ({ slug: c.slug, label: c.name_fa })),
      locations: data.locations.map((l) => ({ slug: l.slug, label: l.name_fa })),
    }),
  })

  // Fallback استاتیک برای first paint
  const staticFallback = {
    classifieds: { categories: CLASSIFIED_CATEGORIES, locations: CITIES },
    jobs: { categories: JOB_CATEGORIES, locations: CITIES },
    businesses: { categories: BUSINESS_CATEGORIES, locations: CITIES },
  }[kind]

  // داده‌های نهایی: اولویت با داده‌های API (اگر لود شده)، وگرنه fallback
  const data = query.data ?? staticFallback
  const categories = data.categories
  const locations = data.locations

  return {
    ...query,
    data,
    categories,
    locations,
    isLoading: query.isLoading && !query.data,
    isError: query.isError,
    error: query.error,
  }
}
