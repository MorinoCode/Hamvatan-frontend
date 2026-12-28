// جایگاه‌های تبلیغاتی پلتفرم. هر جایگاه یک شناسه ثابت دارد که هم فرانت‌اند
// و هم بک‌اند/پنل ادمین از آن استفاده می‌کنند — پس نام‌ها نباید تغییر کنند.
//
// هر جایگاه هر سه قالب تبلیغ (بنر تصویری، کارت تبلیغاتی، لینک متنی) را می‌پذیرد
// تا مدیر آزادانه مدل نمایش تبلیغ را برای هر جایگاه انتخاب کند.

export const PLACEMENT = {
  HOME_HERO: 'home-hero',
  NEWS_TOP: 'news-top',
  NEWS_BOTTOM: 'news-bottom',
  ARTICLE_TOP: 'article-top',
  ARTICLE_BOTTOM: 'article-bottom',
  JOBS_TOP: 'jobs-top',
  JOBS_BOTTOM: 'jobs-bottom',
  JOB_TOP: 'job-top',
  JOB_BOTTOM: 'job-bottom',
  CLASSIFIEDS_TOP: 'classifieds-top',
  CLASSIFIEDS_BOTTOM: 'classifieds-bottom',
  NEWS_INFEED: 'news-infeed',
  CLASSIFIEDS_INFEED: 'classifieds-infeed',
  CLASSIFIED_TOP: 'classified-top',
  CLASSIFIED_BOTTOM: 'classified-bottom',
  BUSINESSES_TOP: 'businesses-top',
  BUSINESSES_BOTTOM: 'businesses-bottom',
  BUSINESS_TOP: 'business-top',
  ADVERTISE_TOP: 'advertise-top',
  STATUS_TOP: 'status-top',
  LISTING_STATUS_TOP: 'listing-status-top',
} as const

export type AdPlacement = (typeof PLACEMENT)[keyof typeof PLACEMENT]

export const AD_TYPE = {
  BANNER: 'banner',
  SPONSORED_CARD: 'sponsored-card',
  TEXT_LINK: 'text-link',
} as const

export type AdType = (typeof AD_TYPE)[keyof typeof AD_TYPE]

export interface PlacementMeta {
  label: string
  /** چه نوع آگهی‌ای در این جایگاه پذیرفته می‌شود (AdSlot بقیه را نادیده می‌گیرد). */
  formats: AdType[]
}

export const AD_PLACEMENTS: Record<AdPlacement, PlacementMeta> = {
  [PLACEMENT.HOME_HERO]: {
    label: 'بیلبورد صفحه اصلی',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.NEWS_TOP]: {
    label: 'بنر بالای فهرست اخبار',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.NEWS_BOTTOM]: {
    label: 'بنر پایین فهرست اخبار',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.ARTICLE_TOP]: {
    label: 'بنر بالای صفحه خبر',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.ARTICLE_BOTTOM]: {
    label: 'پایان خبر',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.JOBS_TOP]: {
    label: 'بنر بالای فهرست آگهی‌های کاری',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.JOBS_BOTTOM]: {
    label: 'بنر پایین فهرست آگهی‌های کاری',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.JOB_TOP]: {
    label: 'بنر بالای صفحه آگهی کاری',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.JOB_BOTTOM]: {
    label: 'بنر پایین صفحه آگهی کاری',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.CLASSIFIEDS_TOP]: {
    label: 'بنر بالای فهرست آگهی‌های متفرقه',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.CLASSIFIEDS_BOTTOM]: {
    label: 'بنر پایین فهرست آگهی‌های متفرقه',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.NEWS_INFEED]: {
    label: 'کارت میان فهرست اخبار',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.CLASSIFIEDS_INFEED]: {
    label: 'کارت میان فهرست آگهی‌های متفرقه',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.CLASSIFIED_TOP]: {
    label: 'بنر بالای صفحه آگهی متفرقه',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.CLASSIFIED_BOTTOM]: {
    label: 'بنر پایین صفحه آگهی متفرقه',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.BUSINESSES_TOP]: {
    label: 'بنر بالای فهرست کسب‌وکارها',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.BUSINESSES_BOTTOM]: {
    label: 'بنر پایین فهرست کسب‌وکارها',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.BUSINESS_TOP]: {
    label: 'بنر بالای پروفایل کسب‌وکار',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.ADVERTISE_TOP]: {
    label: 'بنر بالای صفحه درخواست تبلیغات',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.STATUS_TOP]: {
    label: 'بنر بالای صفحه وضعیت درخواست تبلیغ',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
  [PLACEMENT.LISTING_STATUS_TOP]: {
    label: 'بنر بالای صفحه وضعیت آگهی',
    formats: [AD_TYPE.BANNER, AD_TYPE.SPONSORED_CARD, AD_TYPE.TEXT_LINK],
  },
}

export function getPlacementMeta(placement: AdPlacement): PlacementMeta | null {
  return AD_PLACEMENTS[placement] ?? null
}
