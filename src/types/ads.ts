import type { AdType } from '@/constants/adPlacements'

export interface Ad {
  id: string | number
  type: AdType
  placement?: string
  title?: string
  description?: string
  imageUrl?: string
  imageWidth?: number
  imageHeight?: number
  /** اختیاری: تبلیغ بدون لینک هم نمایش داده می‌شود (کلیک ثبت نمی‌شود). */
  targetUrl: string | null
  sponsor?: string
  ctaLabel?: string
}

export type AdRequestStatus = 'pending' | 'needs_info' | 'approved' | 'rejected'

export interface AdRequestPayload {
  advertiserName: string
  contactName: string
  contactEmail: string | null
  contactPhone: string | null
  message: string | null
}

export interface AdRequestReceipt {
  id: string
  status: AdRequestStatus
  /** فقط وقتی کلاینت جایگاه فرستاده باشد پر است؛ فرم تماس آن را نمی‌فرستد. */
  placement: string | null
  placementLabel: string | null
  createdAt: string
  statusToken: string
  /** همان تماس در ۲۴ ساعت اخیر؛ ردیف ثبت شده ولی برای بازبین علامت خورده. */
  duplicate: boolean
  message: string
}

export interface AdRequestStatusResponse {
  advertiserName: string
  title: string
  message: string
  status: AdRequestStatus
  reviewNote: string
  rejectionReason: string
  placementLabel: string | null
  createdAt: string
  reviewedAt: string | null
}

export type AdPackageTier = 'premium' | 'featured' | 'standard'

export interface AdPackageItem {
  code: string
  label: string
  tier: AdPackageTier
  weeklyPriceSek: number | null
  monthlyPriceSek: number | null
  maxItems: number
  liveAds: number
  availableSlots: number
  isAvailable: boolean
}

export interface AdPackagesResponse {
  currency: string
  items: AdPackageItem[]
}

/** پراپ‌های مشترک همه قالب‌های نمایش آگهی (بنر، کارت، لینک متنی). */
export interface AdContentProps {
  ad: Ad
  containerRef: (element: HTMLElement | null) => void
  onClick: () => void
}
