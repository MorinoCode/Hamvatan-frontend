import { ROUTE_PATTERNS } from '@/config/routes'
import { landingTitle } from '@/lib/landingCopy'
import type { Crumb } from '@/lib/structuredData'

/**
 * سلسله‌مراتب صفحه‌های جزئیات: خانه → بخش → همان صفحه.
 *
 * یک منبع واحد برای هر دو خروجی: `BreadcrumbList` در JSON-LD (سرور) و
 * بردکرامب دیده‌شدنی در صفحه. گوگل انتظار دارد این دو یکی باشند؛ اگر برچسب یا
 * مسیر بخش دو جا نوشته شود، اولین تغییر یکی را از دیگری جدا می‌کند.
 */

export type DetailKind = 'news' | 'jobs' | 'classifieds' | 'businesses'

export const DETAIL_SECTIONS: Record<DetailKind, { path: string; label: string }> = {
  news: { path: ROUTE_PATTERNS.news, label: 'اخبار' },
  jobs: { path: ROUTE_PATTERNS.jobs, label: 'آگهی‌های کاری' },
  classifieds: { path: ROUTE_PATTERNS.classifieds, label: 'آگهی‌های متفرقه' },
  businesses: { path: ROUTE_PATTERNS.businesses, label: 'کسب‌وکارها' },
}

/**
 * صفحهٔ دسته×شهر دوزبانه نیست: سطح آخر همان عنوانی است که در `<h1>` دیده
 * می‌شود (`landingTitle`)، نه رشتهٔ دستی «دسته در شهر». گوگل بردکرامب
 * ساختاریافته را با مسیر دیده‌شدنی مقایسه می‌کند؛ دو متن مختلف برای یک سطح،
 * همان تناقضی است که این ماژول جلویش را می‌گیرد.
 */
export function landingCrumbs(
  kind: 'jobs' | 'businesses',
  pathname: string,
  cityLabel: string,
  categoryLabel: string,
): Crumb[] {
  const section = DETAIL_SECTIONS[kind]
  return [
    { name: 'خانه', path: '/' },
    { name: section.label, path: section.path },
    { name: landingTitle(kind, cityLabel, categoryLabel), path: pathname },
  ]
}

/** سه سطح بردکرامب؛ آخرین مسیر همان pathname رمزگذاری‌شدهٔ درخواست است. */
export function detailCrumbs(kind: DetailKind, pathname: string, label: string): Crumb[] {
  const section = DETAIL_SECTIONS[kind]
  return [
    { name: 'خانه', path: '/' },
    { name: section.label, path: section.path },
    { name: label, path: pathname },
  ]
}
