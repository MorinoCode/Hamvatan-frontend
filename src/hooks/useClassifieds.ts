import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CITIES, CLASSIFIED_CATEGORIES } from '@/constants/categories'
import {
  fetchClassifiedItem,
  fetchClassifieds,
  fetchSimilarClassifieds,
} from '@/services/classifiedsService'
import { fetchTaxonomy } from '@/services/taxonomyService'
import type { ListQuery } from '@/types'
import type { TaxonomyCategory, TaxonomyLocation } from '@/services/taxonomyService'

export const classifiedKeys = {
  all: ['classifieds'] as const,
  list: (params: ListQuery) => ['classifieds', 'list', params] as const,
  item: (id: string) => ['classifieds', 'item', id] as const,
  similar: (id: string) => ['classifieds', 'similar', id] as const,
  expired: (id: string) => ['classifieds', 'expired', id] as const,
  taxonomy: ['classifieds', 'taxonomy'] as const,
}

export function useClassifiedsList(params: ListQuery = {}) {
  return useQuery({
    queryKey: classifiedKeys.list(params),
    queryFn: ({ signal }) => fetchClassifieds(params, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function useClassifiedItem(id: string | undefined) {
  return useQuery({
    queryKey: classifiedKeys.item(id ?? ''),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('شناسه آگهی مشخص نیست')
      return fetchClassifiedItem(id, { signal })
    },
    enabled: Boolean(id),
  })
}

export function useSimilarClassifieds(id: string | undefined) {
  return useQuery({
    queryKey: classifiedKeys.similar(id ?? ''),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('شناسه آگهی مشخص نیست')
      return fetchSimilarClassifieds(id, { signal })
    },
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  })
}

export interface TaxonomyData {
  categories: TaxonomyCategory[]
  locations: TaxonomyLocation[]
}

export function useClassifiedCategories() {
  const query = useQuery<
    import('@/services/taxonomyService').RawTaxonomyResponse,
    Error,
    TaxonomyData
  >({
    queryKey: ['classifieds', 'taxonomy'],
    queryFn: () => fetchTaxonomy('classifieds'),
    staleTime: 5 * 60 * 1000,
    select: (data: import('@/services/taxonomyService').RawTaxonomyResponse) => ({
      categories: data.categories.map((c) => ({ slug: c.slug, label: c.name_fa })),
      locations: data.locations.map((l) => ({ slug: l.slug, label: l.name_fa })),
    }),
  })
  return {
    ...query,
    data: query.data ?? { categories: CLASSIFIED_CATEGORIES, locations: CITIES },
  }
}