// متن‌های ثابت سئو که هم سرور (server/origin.mjs از طریق ssrPrefetch) و هم
// <head> کلاینتی (lib/pageHead.ts) باید دقیقاً یکی ببینند.
export const SITE_DESCRIPTION =
  'اخبار روز سوئد به فارسی، آگهی‌های کاریابی و آگهی‌های متفرقه برای ایرانیان سوئد.'

/**
 * تصویر پیش‌فرض کارت اشتراک‌گذاری (`og:image`) — `frontend/public/og-default.png`
 * با ابعاد ۱۲۰۰×۶۳۰ (نسبت ۱.۹:۱ کارت بزرگ).
 *
 * چرا لازم است: پیش از این `og:image` فقط وقتی ساخته می‌شد که صفحه تصویر
 * داشت؛ صفحهٔ اصلی، فهرست‌ها، آگهی بدون کاور و صفحهٔ کسب‌وکار هیچ تصویری اعلام
 * نمی‌کردند و شبکه‌های اجتماعی کارت خالی/بدون‌تصویر نشان می‌دادند. تصویر کاور
 * خبر وقتی هست، همان می‌ماند؛ این فقط عقب‌نشینی پیش‌فرض است.
 *
 * ابعاد در تگ‌های `og:image:width/height` اعلام می‌شود (فقط برای همین تصویر،
 * چون ابعاد کاورهای خبری را نمی‌دانیم) تا پلتفرم بدون دانلود تصویر چیدمان
 * کارت را بداند. آینهٔ همین ثابت‌ها در `server/head.mjs` است و
 * `src/test/headParity.test.ts` برابری خروجی دو طرف را می‌سنجد.
 */
export const DEFAULT_OG_IMAGE = '/og-default.png'
export const DEFAULT_OG_IMAGE_ALT = 'Hamvatan.se — اخبار سوئد به فارسی'
export const DEFAULT_OG_IMAGE_WIDTH = 1200
export const DEFAULT_OG_IMAGE_HEIGHT = 630
