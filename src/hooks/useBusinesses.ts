import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { BUSINESS_CATEGORIES, CITIES } from '@/constants/categories'
import { fetchBusinessItem, fetchBusinesses } from '@/services/businessesService'
import { fetchTaxonomy } from '@/services/taxonomyService'
import type { ListQuery } from '@/types'
import type { TaxonomyCategory, TaxonomyLocation } from '@/services/taxonomyService'

export const businessKeys = {
  all: ['businesses'] as const,
  list: (params: ListQuery) => ['businesses', 'list', params] as const,
  item: (slug: string) => ['businesses', 'item', slug] as const,
  taxonomy: ['businesses', 'taxonomy'] as const,
}

export function useBusinessesList(params: ListQuery = {}, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: businessKeys.list(params),
    queryFn: ({ signal }) => fetchBusinesses(params, { signal }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useBusinessItem(slug: string | undefined) {
  return useQuery({
    queryKey: businessKeys.item(slug ?? ''),
    queryFn: ({ signal }) => {
      if (!slug) throw new Error('نشانی کسب‌وکار مشخص نیست')
      return fetchBusinessItem(slug, { signal })
    },
    enabled: Boolean(slug),
  })
}

export interface TaxonomyData {
  categories: TaxonomyCategory[]
  locations: TaxonomyLocation[]
}

export function useBusinessCategories() {
  const query = useQuery<
    import('@/services/taxonomyService').RawTaxonomyResponse,
    Error,
    TaxonomyData
  >({
    queryKey: ['businesses', 'taxonomy'],
    queryFn: () => fetchTaxonomy('businesses'),
    staleTime: 5 * 60 * 1000,
    select: (data: import('@/services/taxonomyService').RawTaxonomyResponse) => ({
      categories: data.categories.map((c) => ({ slug: c.slug, label: c.name_fa })),
      locations: data.locations.map((l) => ({ slug: l.slug, label: l.name_fa })),
    }),
  })
  return {
    ...query,
    data: query.data ?? { categories: BUSINESS_CATEGORIES, locations: CITIES },
  }
}