export interface ListQuery {
  category?: string
  /** فیلتر شهر برای صفحه‌های دسته×شهر (jobs/businesses). */
  city?: string
  /** فیلتر نوع همکاری در آگهی‌های کاری. */
  employmentType?: string
  /** فقط آگهی‌های کاری دارای امکان دورکاری. */
  remote?: boolean
  /** فیلتر نوع قیمت در آگهی‌های متفرقه. */
  priceType?: string
  /** حداقل و حداکثر مبلغ در آگهی‌های متفرقه. */
  minPrice?: number
  maxPrice?: number
  /** مرتب‌سازی فهرست متفرقه. */
  sort?: 'newest' | 'price_asc' | 'price_desc'
  limit?: number
  /** cursor keyset؛ برای ادامهٔ فهرست، نه پرش به شماره صفحه. */
  cursor?: string
  /** جست‌وجوی متنی سمت سرور (حداقل ۲ نویسه) در jobs/classifieds/news/businesses. */
  q?: string
  /** شمارش کل را فقط صفحه‌های دسته×شهر می‌خواهند؛ فهرست عادی total نمی‌گیرد. */
  includeTotal?: boolean
}

export interface GlobalSearchResult {
  q: string
  limit: number
  news: NewsItem[]
  jobs: Job[]
  classifieds: Classified[]
  businesses: Business[]
  total: number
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
  address?: string
  mapsUrl?: string
  openingHours?: string
  instagramUrl?: string
  telegramUrl?: string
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
  /** همهٔ تصاویر گالری آگهی (حداکثر ۶ تصویر، فقط در صفحهٔ جزئیات). */
  images?: Array<{
    url: string
    width: number | null
    height: number | null
  }>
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

export type BookmarkTargetType = 'news' | 'job' | 'classified' | 'business'

export interface BookmarkItem {
  id: string
  targetType: BookmarkTargetType
  targetId: string
  slug: string
  title: string
  categorySlug: string | null
  url: string
  createdAt: string
}

export interface BookmarksResponse {
  items: BookmarkItem[]
}

export interface BusinessSubmissionPayload {
  name: string
  categorySlug: string
  citySlug?: string | null
  tagline?: string | null
  description: string
  contactEmail: string
  contactPhone?: string | null
  websiteUrl?: string | null
  address?: string | null
  mapsUrl?: string | null
  openingHours?: string | null
  instagramUrl?: string | null
  telegramUrl?: string | null
}

export interface BusinessSubmissionReceipt {
  id: string
  slug: string
  name: string
  status: string
  createdAt: string
  message: string
}
