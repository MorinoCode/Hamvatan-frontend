import type { ExpiredListingDetails } from '@/types'

/**
 * جزئیات ۴۱۰ آگهی منقضی را از خطای React Query/axios می‌خواند.
 *
 * روی کلاینت خطا معمولاً `ApiError` است؛ اما وضعیت hydrate‌شدهٔ SSR خطا را
 * به‌صورت شیء ساده در کش دارد. بنابراین به کلاس وابسته نیستیم و فقط
 * `status/detail` را می‌خوانیم.
 */
export function expiredListingDetails(error: unknown): ExpiredListingDetails | null {
  if (!error || typeof error !== 'object') return null
  const candidate = error as { status?: unknown; details?: unknown }
  if (candidate.status !== 410) return null

  const details = candidate.details
  if (!details || typeof details !== 'object') return null
  const record = details as Record<string, unknown>
  if (typeof record.title !== 'string' || !record.title) return null

  return {
    kind: record.kind === 'classified' ? 'classified' : 'job',
    id: typeof record.id === 'string' ? record.id : String(record.id ?? ''),
    title: record.title,
    category: typeof record.category === 'string' ? record.category : '',
    expiredAt: typeof record.expiredAt === 'string' ? record.expiredAt : null,
  }
}
