import { apiClient } from '@/services/apiClient'

export type ContentReportTargetType = 'classified' | 'job' | 'news' | 'business'

export type ContentReportReason = 'scam' | 'spam' | 'copyright' | 'inappropriate' | 'other'

export interface ContentReportPayload {
  targetType: ContentReportTargetType
  targetId: string
  reason: ContentReportReason
  details?: string | null
  reporterEmail?: string | null
}

export interface ContentReportReceipt {
  ok: boolean
  message: string
}

/** گزارش تخلف عمومی؛ پاسخ شناسه‌ای برنمی‌گرداند و گزارش در صف پنل می‌نشیند. */
export function submitContentReport(payload: ContentReportPayload): Promise<ContentReportReceipt> {
  return apiClient.post<ContentReportReceipt>('/reports', payload)
}
