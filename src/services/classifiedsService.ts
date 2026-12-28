import type { Classified, CursorPage, ListQuery } from '@/types'
import { apiClient, type RequestOptions } from '@/services/apiClient'

// GET /classifieds?category=&city=&limit=&cursor= → { items, limit, hasMore, nextCursor }
export function fetchClassifieds(
  { category, city, priceType, minPrice, maxPrice, sort, limit, cursor, q }: ListQuery = {},
  { signal }: RequestOptions = {},
): Promise<CursorPage<Classified>> {
  return apiClient.get<CursorPage<Classified>>('/classifieds', {
    params: { category, city, priceType, minPrice, maxPrice, sort, limit, cursor, q },
    signal,
  })
}

export function fetchClassifiedItem(
  idOrSlug: string,
  { signal }: RequestOptions = {},
): Promise<Classified> {
  return apiClient.get<Classified>(`/classifieds/${encodeURIComponent(idOrSlug)}`, { signal })
}

// آگهی‌های مشابه همان دسته (حداکثر ۴)؛ خود آگهی در پاسخ نیست.
export async function fetchSimilarClassifieds(
  idOrSlug: string,
  { signal }: RequestOptions = {},
): Promise<Classified[]> {
  const response = await apiClient.get<{ items: Classified[] }>(
    `/classifieds/${encodeURIComponent(idOrSlug)}/similar`,
    { signal },
  )
  return response.items
}
