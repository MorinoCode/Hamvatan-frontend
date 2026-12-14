export interface HeadSourceMeta {
  title: string
  description: string
  type: 'website' | 'article' | 'profile'
  image?: string
  /**
   * تصویر LCP (کاور خبر)؛ با `<link rel="preload" as="image">` می‌آید.
   * `srcSet`/`sizes`/`type` از همان `coverPreload` کلاینت می‌آید.
   */
  preloadImage?: { href: string; srcSet?: string; sizes?: string; type?: string }
}

export interface HeadSource {
  meta: HeadSourceMeta
  status?: number
  canonicalPath?: string | null
  locale?: 'fa' | 'sv'
  alternates?: Array<{ hreflang: string; path: string }>
  noindex?: boolean
  jsonLd?: unknown[]
}

/** تصویر پیش‌فرض `og:image` (۱۲۰۰×۶۳۰) و alt/ابعاد آن؛ آینهٔ `src/lib/siteCopy.ts`. */
export const DEFAULT_OG_IMAGE: string
export const DEFAULT_OG_IMAGE_ALT: string
export const DEFAULT_OG_IMAGE_WIDTH: number
export const DEFAULT_OG_IMAGE_HEIGHT: number

/** متن ایمن برای عنوان/توضیح و مقادیر attribute. */
export function escapeHtml(value: unknown): string

/**
 * صفحهٔ نتیجهٔ جست‌وجو (`?q=` غیرخالی)؛ آینهٔ `isSearchResultPath` در
 * `src/lib/pageHead.ts`. همان صفحه‌ها `noindex, follow` می‌گیرند.
 */
export function isSearchResultPath(url: string): boolean

/**
 * مسیر canonical: بدون پارامترهای صفحه‌بندی (`cursor`, `limit`, ...)، با
 * پارامترهای پایدار مرتب‌شده و بدون اسلش انتهایی. آینهٔ `canonicalPath` در
 * `src/lib/pageHead.ts`؛ تست برابری دو پیاده‌سازی را می‌سنجد.
 */
export function cleanPagePath(url: string): string

/**
 * رشتهٔ HTML تگ‌های head همان مسیر (همان چیزی که `origin.mjs` در `<!--ssr-head-->`
 * می‌گذارد). تست هم‌سانی با `src/lib/pageHead.ts` از همین تابع استفاده می‌کند.
 */
export function headTagsHtml(
  result: HeadSource,
  options?: { origin?: string; url?: string; siteName?: string },
): string
