import type { AdPlacement } from '@/constants/adPlacements'
import { apiClient, type RequestOptions } from '@/services/apiClient'
import type { Ad } from '@/types'

// قرارداد پیاده‌شده در بک‌اند (backend/src/routes/ads.js؛ توضیح در BRAIN.md بخش ۵):
//   GET  /ads                                  →  { [placement]: Ad[] }  (همهٔ جایگاه‌ها، یک پاسخ)
//   GET  /ads?placements=news-top,jobs-top     →  { [placement]: Ad[] }  (دسته‌ای)
//   GET  /ads?placement=news-top&limit=2    →  [{ id, type, placement, ... }]
//   POST /ads/impressions { adId }
//   POST /ads/clicks      { adId }

/**
 * 한 یا چند جایگاه فعال در یک درخواست.
 *
 * یک صفحه چند `AdSlot` دارد (صفحهٔ اصلی چهار تا)؛ اگر هر اسلات جدا درخواست
 * بدهد، هر بازگشت به تب چهار رفت‌وبرگست به API می‌سازد. با یک کلید مشترک،
 * React Query هر تعداد اسلات را به همین یک درخواست تبدیل می‌کند.
 *
 * @param placements فهرست کدهای جایگاه (مثل `['home-hero', 'news-top']`).
 *   اگر خالی باشد، همه جایگاه‌ها برگردانده می‌شوند (برای سازگاری با کلاینت‌های قبلی).
 */

/**
 * آگهی‌های هر جایگاه؛ جایگاه بی‌آگهی کلید ندارد یا آرایهٔ خالی دارد.
 * `null` یعنی مدیر جایگاه را در پنل خاموش کرده و قاب آن نباید دیده شود.
 */
export type AdBoard = Partial<Record<AdPlacement, Ad[] | null>>

export function fetchAdsBoard({
  placements,
  signal,
}: { placements?: AdPlacement | AdPlacement[]; signal?: AbortSignal } = {}): Promise<AdBoard> {
  const params: Record<string, string> = {}
  if (placements) {
    const codes = Array.isArray(placements) ? placements : [placements]
    params.placements = codes.join(',')
  }
  return apiClient.get<AdBoard>('/ads', { params, signal })
}

export interface FetchAdsParams {
  placement: AdPlacement
  limit?: number
}

/** تک‌جایگاهی؛ برای جاهایی که فقط یک جایگاه لازم دارند. */
export function fetchAds(
  { placement, limit }: FetchAdsParams,
  { signal }: RequestOptions = {},
): Promise<Ad[]> {
  return apiClient.get<Ad[]>('/ads', { params: { placement, limit }, signal })
}

// ردیابی نباید تجربه کاربر را خراب کند؛ خطای ردیابی بی‌صدا نادیده گرفته می‌شود.
export function trackAdImpression(adId: Ad['id'], placement?: AdPlacement): Promise<unknown> {
  return apiClient.post<unknown>('/ads/impressions', { adId, placement }).catch(() => null)
}

export function trackAdClick(adId: Ad['id'], placement?: AdPlacement): Promise<unknown> {
  return apiClient.post<unknown>('/ads/clicks', { adId, placement }).catch(() => null)
}
