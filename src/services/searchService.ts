import { apiClient, type RequestOptions } from '@/services/apiClient'
import type { GlobalSearchResult } from '@/types'

export function fetchGlobalSearch(
  q: string,
  limit = 6,
  { signal }: RequestOptions = {},
): Promise<GlobalSearchResult> {
  return apiClient.get<GlobalSearchResult>('/search', {
    params: { q, limit },
    signal,
  })
}
