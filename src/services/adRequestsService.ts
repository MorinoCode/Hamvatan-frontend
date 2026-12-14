import { apiClient, type RequestOptions } from '@/services/apiClient'
import type { AdRequestPayload, AdRequestReceipt, AdRequestStatusResponse } from '@/types'

// ثبت درخواست تبلیغ از سایت. هیچ آگهی‌ای اینجا منتشر نمی‌شود؛ سرور فقط یک
// ردیف «در انتظار تأیید» می‌سازد و مدیر آن را در پنل بررسی می‌کند.

export function submitAdRequest(payload: AdRequestPayload): Promise<AdRequestReceipt> {
  return apiClient.post<AdRequestReceipt>('/ad-requests', payload)
}

export function fetchAdRequestStatus(
  token: string,
  { signal }: RequestOptions = {},
): Promise<AdRequestStatusResponse> {
  return apiClient.get<AdRequestStatusResponse>(`/ad-requests/status/${encodeURIComponent(token)}`, {
    signal,
  })
}
