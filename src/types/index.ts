import type { AdType } from '@/constants/adPlacements'

// تایپ‌های مشترک دامنه؛ شکل پاسخ‌های API همین‌جاست تا کامپوننت‌ها، هوک‌ها و
// سرویس‌ها یک قرارداد واحد داشته باشند و تغییر بک‌اند فقط یک‌جا اصلاح شود.

/** خطاهای فیلدی سرور: { email: 'ایمیل معتبر نیست' } */
export type FieldErrors = Partial<Record<string, string>>

// ---------- احراز هویت ----------

export interface User {
  id: string | number
  displayName: string
  email: string
  role?: string
  emailVerified?: boolean
  createdAt?: string
}

export interface MeResponse {
  user: User | null
}

export interface AuthResponse {
  user: User
}

export interface LoginPayload {
  email: string
  password: string
}

export interface SignupPayload {
  displayName: string
  email: string
  password: string
}

// ---------- محتوا ----------

export interface ListQuery {
  category?: string
  /** فیلتر شهر برای صفحه‌های دسته×شهر (jobs/businesses). */
  city?: string
  limit?: number
  /** cursor keyset؛ برای ادامهٔ فهرست، نه پرش به شماره صفحه. */
  cursor?: string
  /** جست‌وجوی متنی سمت سرور (حداقل ۲ نویسه) در jobs/classifieds/news/businesses. */
  q?: string
  /** شمارش کل را فقط صفحه‌های دسته×شهر می‌خواهند؛ فهرست عادی total نمی‌گیرد. */
  includeTotal?: boolean
}

/**
 * پاسخ فهرست‌های عمومی: keyset بدون شمارش کل.
 * `nextCursor` فقط وقتی مقدار دارد که صفحهٔ بعدی وجود داشته باشد.
 */
export interface CursorPage<T> {
  items: T[]
  limit: number
  hasMore: boolean
  nextCursor: string | null
  /** فقط وقتی query با `includeTotal=1` خواسته شده باشد. */
  total?: number
}

export interface NewsItem {
  id: string | number
  slug: string
  title: string
  excerpt?: string
  /**
   * نسخهٔ سوئدی اختیاری؛ نبودنش یعنی خبر فقط فارسی دارد. این سه فیلد همیشه
   * با هم می‌آیند: سرور نیمه‌ترجمه را اصلاً نمی‌فرستد.
   */
  titleSv?: string
  excerptSv?: string
  bodySv?: string[]
  body?: string[]
  category: string
  publishedAt: string
  readingTime?: number
  source?: string
  /** نشانی خبر اصلی (انتساب)؛ همان که در JSON-LD به‌عنوان isBasedOn می‌آید. */
  sourceUrl?: string
  /** تصویر کاور ثبت‌شده در دیتابیس؛ خبر بدون تصویر هم منتشر می‌شود. */
  image?: string
  /** متن جانشین همان کاور؛ خبرهای تازه همیشه دارند، ردیف‌های قدیمی ممکن است نه. */
  imageAlt?: string
  /** آخرین ویرایش رکورد؛ برای dateModified در JSON-LD. */
  updatedAt?: string
  /** نام سوئدی دسته؛ برای articleSection و breadcrumb در نسخهٔ /sv. */
  categoryNameSv?: string | null
}

export interface Job {
  id: string | number
  slug: string
  title: string
  company: string
  category: string
  type: string
  city?: string
  salary?: string
  /** خلاصهٔ کوتاه (حدود ۱۶۰ نویسه) که فقط پاسخ فهرست می‌برد. */
  summary?: string
  /** متن کامل؛ فقط پاسخ صفحهٔ جزئیات این را دارد. */
  description?: string
  publishedAt: string
  languages?: string[]
  /** فقط در صفحه جزئیات؛ همان نشانی درخواستی که پنل ثبت می‌کند. */
  applyUrl?: string
  /** فقط در صفحه جزئیات؛ جایگزین درخواست وقتی نشانی بیرونی ثبت نشده است. */
  contactEmail?: string
  /** فقط در صفحه جزئیات؛ شماره تماس اختیاری آگهی‌دهنده (E.164). */
  contactPhone?: string
  /** فقط در صفحه جزئیات؛ مهلت درخواست (validThrough). */
  expiresAt?: string
  /** فقط در صفحه جزئیات؛ لوگوی کارفرما برای hiringOrganization.logo. */
  companyLogoUrl?: string
  /** فقط در صفحه جزئیات؛ حقوق خام برای baseSalary (رشتهٔ نمایشی کافی نیست). */
  salaryMin?: number | null
  salaryMax?: number | null
  salaryCurrency?: string
  salaryPeriod?: string
  /** امکان دورکاری (TELECOMMUTE) مستقل از type. */
  isRemote?: boolean
  /** وب‌سایت کارفرما برای hiringOrganization.sameAs. */
  companyWebsiteUrl?: string | null
  /** نام سوئدی شهر و استان (län) برای دادهٔ ساختاریافته. */
  cityNameSv?: string | null
  cityCounty?: string | null
}

export interface Business {
  id: string | number
  slug: string
  name: string
  tagline?: string
  /** متن معرفی، شکسته‌شده به پاراگراف */
  description?: string[]
  category?: string
  categoryLabel?: string
  city?: string
  cityLabel?: string
  websiteUrl?: string
  logoUrl?: string
  contactEmail?: string
  contactPhone?: string
  isVerified?: boolean
  publishedAt?: string
  /** نام سوئدی شهر و استان (län) برای addressRegion در JSON-LD. */
  cityNameSv?: string | null
  cityCounty?: string | null
}

export interface Classified {
  id: string | number
  slug: string
  title: string
  /** خلاصهٔ کوتاه (حدود ۱۶۰ نویسه) که فقط پاسخ فهرست می‌برد. */
  summary?: string
  /** متن کامل؛ فقط پاسخ صفحهٔ جزئیات این را دارد. */
  description?: string
  category: string
  city?: string
  price?: string
  publishedAt: string
  /** آدرس تصویر اول آگهی (اگر وجود داشته باشد). */
  imageUrl?: string
  /** شیء تصویر کامل با ابعاد برای responsiveImage. */
  image?: {
    url: string
    width: number | null
    height: number | null
  }
  // تماس آگهی‌دهنده فقط در پاسخ صفحهٔ جزئیات برمی‌گردند.
  contactName?: string
  contactEmail?: string
  contactPhone?: string
  /** فیلدهای ساختاریافتهٔ قیمت و تاریخ برای Product/Service/Offer JSON-LD. */
  priceAmount?: number | null
  priceType?: string | null
  currency?: string | null
  expiresAt?: string | null
  updatedAt?: string | null
  cityNameSv?: string | null
  cityCounty?: string | null
}

// ---------- تبلیغات ----------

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

// ---------- درخواست تبلیغات (پیش از تأیید مدیر) ----------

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

/** پراپ‌های مشترک همه قالب‌های نمایش آگهی (بنر، کارت، لینک متنی). */
export interface AdContentProps {
  ad: Ad
  containerRef: (element: HTMLElement | null) => void
  onClick: () => void
}
