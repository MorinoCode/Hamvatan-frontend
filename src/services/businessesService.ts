import type {
  Business,
  BusinessSubmissionPayload,
  BusinessSubmissionReceipt,
  CursorPage,
  ListQuery,
} from '@/types'
import { apiClient, type RequestOptions } from '@/services/apiClient'

// GET /businesses?category=&city=&limit=&cursor= → { items, limit, hasMore, nextCursor }
// `includeTotal` فقط در صفحه‌های دسته×شهر به `1` تبدیل می‌شود.
export function fetchBusinesses(
  { category, city, limit, cursor, q, includeTotal }: ListQuery = {},
  { signal }: RequestOptions = {},
): Promise<CursorPage<Business>> {
  return apiClient.get<CursorPage<Business>>('/businesses', {
    params: { category, city, limit, cursor, q, includeTotal: includeTotal ? '1' : undefined },
    signal,
  })
}

export function fetchBusinessItem(
  idOrSlug: string,
  { signal }: RequestOptions = {},
): Promise<Business> {
  return apiClient.get<Business>(`/businesses/${encodeURIComponent(idOrSlug)}`, { signal })
}

export function submitBusiness(
  payload: BusinessSubmissionPayload,
): Promise<BusinessSubmissionReceipt> {
  return apiClient.post<BusinessSubmissionReceipt>('/businesses', payload)
}
