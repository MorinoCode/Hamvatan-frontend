/** آگهی ثبت‌شده توسط کاربر (کاری یا متفرقه) — پیش از تأیید فقط در صف است. */
export type ListingKind = 'classified' | 'job'

export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'active'
  | 'paused'
  | 'expired'
  | 'rejected'

/** اطلاعات کوتاه و عمومی آگهی منقضی که API با ۴۱۰ برمی‌گرداند. */
export interface ExpiredListingDetails {
  kind: ListingKind
  id: string
  title: string
  /** اسلاگ دسته؛ برای پیشنهاد آگهی‌های همان دسته. */
  category: string
  expiredAt: string | null
}

/** بستهٔ آمادهٔ صفحهٔ ۴۱۰: جزئیات آگهی + پیشنهادهای زندهٔ همان دسته. */
export interface ExpiredListingContext<T> {
  details: ExpiredListingDetails
  similar: T[]
}

export interface ListingReceipt {
  kind: ListingKind
  id: string
  slug: string
  status: ListingStatus
  createdAt: string
  /** توکن غیرقابل‌حدس برای پیگیری وضعیت توسط خود آگهی‌دهنده. */
  statusToken: string
  duplicate: boolean
  message: string
  /** پیام هشدار برای حفظ محرمانه نگه‌داشتن لینک مدیریت. */
  warning?: string
}

export interface ListingStatusContent {
  title: string
  description: string
  categorySlug: string
  citySlug: string
  // فیلدهای هر نوع آگهی؛ فقط همان‌هایی که به نوع مربوط‌اند پر می‌شوند.
  employmentType?: string
  companyName?: string
  applyUrl?: string
  salaryMin?: number | null
  salaryMax?: number | null
  priceType?: 'fixed' | 'negotiable' | 'free' | 'per_month'
  priceAmount?: number | null
  currency?: string
  contactName?: string
  contactEmail: string
  contactPhone?: string
  imageUrl?: string | null
  images?: Array<{ url: string; width: number | null; height: number | null }>
}

export interface ListingStatusResponse {
  kind: ListingKind
  title: string
  status: ListingStatus
  createdAt: string
  categoryLabel: string
  cityLabel: string
  companyName?: string
  duplicate: boolean
  /** مهلت نمایش؛ پس از تمدید ۳۰ روز جلو می‌رود. */
  expiresAt?: string | null
  /** فقط وقتی آگهی‌دهنده خودش آن را بسته باشد (نه انقضای زمانی). */
  closedAt?: string | null
  renewedAt?: string | null
  renewalDays: number
  canEdit: boolean
  canRenew: boolean
  content: ListingStatusContent
}

export interface OwnedListingItem extends ListingStatusResponse {
  id: string
  slug: string
  canClose: boolean
  viewsCount?: number
}

export interface OwnedListingsResponse {
  items: OwnedListingItem[]
}

// ---------- هشدار جست‌وجوی ذخیره‌شده ----------

export type SavedAlertKind = 'job' | 'classified'

export interface SavedAlertPayload {
  email: string
  kind: SavedAlertKind
  categorySlug?: string
  q?: string
}

export interface SavedAlertReceipt {
  message: string
}

export interface SavedAlertInfo {
  kind: SavedAlertKind
  categorySlug: string | null
  categoryLabel: string
  q: string
  status: 'active' | 'unsubscribed'
  createdAt: string
  lastNotifiedAt: string | null
}
