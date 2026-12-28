import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CITIES, JOB_CATEGORIES } from '@/constants/categories'
import { fetchJobItem, fetchJobs, fetchSimilarJobs } from '@/services/jobsService'
import { fetchTaxonomy } from '@/services/taxonomyService'
import type { ListQuery } from '@/types'
import type { TaxonomyCategory, TaxonomyLocation } from '@/services/taxonomyService'

export const jobKeys = {
  all: ['jobs'] as const,
  list: (params: ListQuery) => ['jobs', 'list', params] as const,
  item: (id: string) => ['jobs', 'item', id] as const,
  similar: (id: string) => ['jobs', 'similar', id] as const,
  expired: (id: string) => ['jobs', 'expired', id] as const,
  taxonomy: ['jobs', 'taxonomy'] as const,
}

export function useJobsList(params: ListQuery = {}, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: jobKeys.list(params),
    queryFn: ({ signal }) => fetchJobs(params, { signal }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useJobItem(id: string | undefined) {
  return useQuery({
    queryKey: jobKeys.item(id ?? ''),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('شناسه آگهی مشخص نیست')
      return fetchJobItem(id, { signal })
    },
    enabled: Boolean(id),
  })
}

export function useSimilarJobs(id: string | undefined) {
  return useQuery({
    queryKey: jobKeys.similar(id ?? ''),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('شناسه آگهی مشخص نیست')
      return fetchSimilarJobs(id, { signal })
    },
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
  })
}

export interface TaxonomyData {
  categories: TaxonomyCategory[]
  locations: TaxonomyLocation[]
}

export function useJobCategories() {
  const query = useQuery<
    import('@/services/taxonomyService').RawTaxonomyResponse,
    Error,
    TaxonomyData
  >({
    queryKey: jobKeys.taxonomy,
    queryFn: () => fetchTaxonomy('jobs'),
    staleTime: 5 * 60 * 1000,
    select: (data: import('@/services/taxonomyService').RawTaxonomyResponse) => ({
      categories: data.categories.map((c) => ({ slug: c.slug, label: c.name_fa })),
      locations: data.locations.map((l) => ({ slug: l.slug, label: l.name_fa })),
    }),
  })
  return {
    ...query,
    data: query.data ?? { categories: JOB_CATEGORIES, locations: CITIES },
  }
}