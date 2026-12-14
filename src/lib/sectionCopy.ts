import { SITE_DESCRIPTION } from '@/lib/siteCopy'

/**
 * عنوان و توضیح صفحه‌های فهرست و صفحهٔ اصلی.
 *
 * همین متن‌ها هم در SSR (`lib/ssrPrefetch.ts`) و هم در `<head>` کلاینتی
 * (`hooks/usePageHead.ts`) استفاده می‌شوند؛ یک منبع واحد تا ناوبری داخل SPA
 * دقیقاً همان متای HTML اولیه را نگه دارد و متن دو جا از هم جدا نشود.
 */

export type ListSection = 'news' | 'jobs' | 'classifieds' | 'businesses'

export interface SectionHead {
  title: string
  description: string
}

interface SectionCopy {
  title: string
  /** عنوان صفحه وقتی فیلتر دسته فعال است؛ برچسب فارسی دسته داخلش می‌آید. */
  categoryTitle: (label: string) => string
  description: string
}

const LIST_COPY: Record<ListSection, SectionCopy> = {
  news: {
    title: 'اخبار سوئد',
    categoryTitle: (label) => `اخبار ${label}`,
    description: 'خبرهای مهم سوئد، خلاصه‌شده و به فارسی، با ذکر منبع اصلی.',
  },
  jobs: {
    title: 'آگهی‌های کاری در سوئد',
    categoryTitle: (label) => `آگهی‌های کاری ${label}`,
    description: 'فرصت‌های شغلی برای ایرانیان سوئد؛ از کارفرمایان فارسی‌زبان تا شرکت‌های سوئدی.',
  },
  classifieds: {
    title: 'آگهی‌های متفرقه',
    categoryTitle: (label) => `آگهی‌های ${label}`,
    description: 'خانه، وسایل، خدمات و هر چیزی که جامعه ایرانی سوئد به آن نیاز دارد.',
  },
  businesses: {
    title: 'کسب‌وکارهای ایرانی سوئد',
    categoryTitle: (label) => `کسب‌وکارهای ${label}`,
    description:
      'معرفی کسب‌وکارها و خدمات ایرانیان در سوئد؛ هر پروفایل با معرفی کامل و نشانی وب‌سایت.',
  },
}

/** عنوان/توضیح فهرست؛ `categoryLabel` فقط وقتی دستهٔ URL معتبر است فرستاده می‌شود. */
export function listHead(section: ListSection, categoryLabel?: string | null): SectionHead {
  const copy = LIST_COPY[section]
  return {
    title: categoryLabel ? copy.categoryTitle(categoryLabel) : copy.title,
    description: copy.description,
  }
}

/** صفحهٔ اصلی همان توضیح پیش‌فرض سایت را دارد (همان متن index.html). */
export function homeHead(): SectionHead {
  return { title: 'اخبار سوئد به فارسی', description: SITE_DESCRIPTION }
}
