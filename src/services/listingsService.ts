import { apiClient, type RequestOptions } from '@/services/apiClient'
import type {
  ClassifiedAdEditPayload,
  ClassifiedAdPayload,
  JobAdPayload,
} from '@/lib/listingForm'
import type {
  ListingKind,
  ListingReceipt,
  ListingStatusResponse,
  OwnedListingItem,
  OwnedListingsResponse,
} from '@/types'

// ثبت آگهی توسط کاربر: ردیف با وضعیت «در انتظار بررسی» ساخته می‌شود و سرور
// توکن پیگیری برمی‌گرداند. هیچ آگهی‌ای از این مسیر مستقیم منتشر نمی‌شود.

export function createClassifiedAd(payload: ClassifiedAdPayload): Promise<ListingReceipt> {
  return apiClient.post<ListingReceipt>('/classifieds', payload)
}

export function createJobAd(payload: JobAdPayload): Promise<ListingReceipt> {
  return apiClient.post<ListingReceipt>('/jobs', payload)
}

/**
 * آپلود تصویر آگهی متفرقه (عمومی، بدون احراز هویت).
 * مسیر بک‌اند: POST /api/classifieds/images
 * بازگرداندن: { url, width, height, size, mimeType, variants }
 */
export function uploadClassifiedImage(file: File): Promise<{
  url: string
  width: number
  height: number
  size: number
  mimeType: string
  variants?: Record<string, { url: string; width: number; height: number }>
}> {
  const formData = new FormData()
  formData.append('file', file)
  return apiClient.post('/classifieds/images', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

function collectionOf(kind: ListingKind) {
  return kind === 'job' ? 'jobs' : 'classifieds'
}

export function fetchListingStatus(
  kind: ListingKind,
  token: string,
  { signal }: RequestOptions = {},
): Promise<ListingStatusResponse> {
  return apiClient.get<ListingStatusResponse>(
    `/${collectionOf(kind)}/status/${encodeURIComponent(token)}`,
    { signal },
  )
}

// ویرایش/تمدید/بستن با همان توکن پیگیری؛ مالکیت با توکن اثبات می‌شود.
export function updateListing(
  kind: ListingKind,
  token: string,
  payload: ClassifiedAdEditPayload | JobAdPayload,
): Promise<ListingStatusResponse> {
  return apiClient.patch<ListingStatusResponse>(
    `/${collectionOf(kind)}/status/${encodeURIComponent(token)}`,
    payload,
  )
}

export function renewListing(
  kind: ListingKind,
  token: string,
): Promise<ListingStatusResponse> {
  return apiClient.post<ListingStatusResponse>(
    `/${collectionOf(kind)}/status/${encodeURIComponent(token)}/renew`,
  )
}

export function closeListing(kind: ListingKind, token: string): Promise<ListingStatusResponse> {
  return apiClient.post<ListingStatusResponse>(
    `/${collectionOf(kind)}/status/${encodeURIComponent(token)}/close`,
  )
}

export function rotateListingToken(
  kind: ListingKind,
  token: string,
): Promise<{ token: string; expiresAt: string }> {
  return apiClient.post(
    `/${collectionOf(kind)}/status/${encodeURIComponent(token)}/rotate`,
  )
}

// ---------- مدیریت آگهی‌های کاربر از داخل حساب کاربری (/account) ----------

export function fetchMyListings(
  { signal }: RequestOptions = {},
): Promise<OwnedListingsResponse> {
  return apiClient.get<OwnedListingsResponse>('/my/listings', { signal })
}

export function updateMyListing(
  kind: ListingKind,
  id: string,
  payload: ClassifiedAdEditPayload | JobAdPayload,
): Promise<OwnedListingItem> {
  return apiClient.patch<OwnedListingItem>(
    `/my/listings/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
    payload,
  )
}

export function renewMyListing(kind: ListingKind, id: string): Promise<OwnedListingItem> {
  return apiClient.post<OwnedListingItem>(
    `/my/listings/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/renew`,
  )
}

export function closeMyListing(kind: ListingKind, id: string): Promise<OwnedListingItem> {
  return apiClient.post<OwnedListingItem>(
    `/my/listings/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/close`,
  )
}

/** ثبت یک بازدید برای آگهی فعال (برای نمایش آمار به صاحب آگهی). */
export function recordListingView(kind: ListingKind, slug: string): Promise<void> {
  return apiClient.post<void>(`/${collectionOf(kind)}/${encodeURIComponent(slug)}/view`)
}
