import { apiClient, type RequestOptions } from '@/services/apiClient'
import type {
  AdPackagesResponse,
  AdRequestPayload,
  AdRequestReceipt,
  AdRequestStatusResponse,
} from '@/types'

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

export function fetchAdPackages(
  { signal }: RequestOptions = {},
): Promise<AdPackagesResponse> {
  return apiClient.get<AdPackagesResponse>('/ads/packages', { signal })
}
