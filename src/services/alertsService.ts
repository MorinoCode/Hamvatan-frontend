import { apiClient, type RequestOptions } from '@/services/apiClient'
import type { SavedAlertInfo, SavedAlertPayload, SavedAlertReceipt } from '@/types'

// هشدار جست‌وجوی ذخیره‌شده: ثبت عمومی بدون حساب کاربری؛ توکن مدیریت فقط
// داخل ایمیل می‌آید و در پاسخ ثبت برنمی‌گردد.

export function subscribeSavedAlert(payload: SavedAlertPayload): Promise<SavedAlertReceipt> {
  return apiClient.post<SavedAlertReceipt>('/alerts', payload)
}

export function fetchSavedAlert(
  token: string,
  { signal }: RequestOptions = {},
): Promise<SavedAlertInfo> {
  return apiClient.get<SavedAlertInfo>(`/alerts/${encodeURIComponent(token)}`, { signal })
}

export function unsubscribeSavedAlert(token: string): Promise<{ status: 'unsubscribed' }> {
  return apiClient.post<{ status: 'unsubscribed' }>(
    `/alerts/${encodeURIComponent(token)}/unsubscribe`,
  )
}
