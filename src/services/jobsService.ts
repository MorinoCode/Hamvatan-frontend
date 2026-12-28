import type { CursorPage, Job, ListQuery } from '@/types'
import { apiClient, type RequestOptions } from '@/services/apiClient'

// GET /jobs?category=&city=&limit=&cursor= → { items, limit, hasMore, nextCursor }
// `includeTotal` فقط در صفحه‌های دسته×شهر به `1` تبدیل می‌شود.
export function fetchJobs(
  { category, city, employmentType, remote, limit, cursor, q, includeTotal }: ListQuery = {},
  { signal }: RequestOptions = {},
): Promise<CursorPage<Job>> {
  return apiClient.get<CursorPage<Job>>('/jobs', {
    params: {
      category,
      city,
      employmentType,
      remote: remote ? '1' : undefined,
      limit,
      cursor,
      q,
      includeTotal: includeTotal ? '1' : undefined,
    },
    signal,
  })
}

export function fetchJobItem(idOrSlug: string, { signal }: RequestOptions = {}): Promise<Job> {
  return apiClient.get<Job>(`/jobs/${encodeURIComponent(idOrSlug)}`, { signal })
}

// آگهی‌های مشابه همان دسته (حداکثر ۴)؛ خود آگهی در پاسخ نیست.
export async function fetchSimilarJobs(
  idOrSlug: string,
  { signal }: RequestOptions = {},
): Promise<Job[]> {
  const response = await apiClient.get<{ items: Job[] }>(
    `/jobs/${encodeURIComponent(idOrSlug)}/similar`,
    { signal },
  )
  return response.items
}
