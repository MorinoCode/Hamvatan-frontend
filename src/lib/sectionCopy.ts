import {
  BUSINESS_CATEGORIES,
  CLASSIFIED_CATEGORIES,
  JOB_CATEGORIES,
  NEWS_CATEGORIES,
  type CategoryOption,
} from '@/constants/categories'
import { newsCategoryIntro } from '@/lib/newsCategoryIntro'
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
  categoryDescription: (label: string) => string
}

function slugByLabel(list: readonly CategoryOption[], label: string): string | undefined {
  return list.find((item) => item.label === label)?.slug
}

const JOB_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  it: 'کاریابی و استخدام IT و برنامه‌نویسی در سوئد؛ فرصت‌های شغلی توسعه نرم‌افزار، داده و شبکه برای فارسی‌زبانان.',
  sales: 'کاریابی و استخدام فروش و بازاریابی در سوئد؛ آگهی‌های کار در فروش، بازاریابی دیجیتال و توسعه کسب‌وکار.',
  restaurant: 'کاریابی و استخدام رستوران و کافه در سوئد؛ فرصت‌های شغلی آشپز، باریستا و سالن‌دار در شهرهای سوئد.',
  construction: 'کاریابی و استخدام ساختمان و تعمیرات در سوئد؛ آگهی‌های کار فنی، تأسیسات، نجاری و بازسازی.',
  transport: 'کاریابی و استخدام حمل‌ونقل در سوئد؛ فرصت‌های شغلی رانندگی، پیک، توزیع و لجستیک.',
  finance: 'کاریابی و استخدام حسابداری و مالی در سوئد؛ آگهی‌های شغلی حسابدار، مشاور مالی و امور مالیاتی.',
  health: 'کاریابی و استخدام بهداشت و مراقبت در سوئد؛ فرصت‌های شغلی پرستاری، مراقبت و کادر درمان.',
  education: 'کاریابی و استخدام آموزش در سوئد؛ فرصت‌های تدریس، مربیگری، مدرس زبان و آموزشگاه‌ها.',
  office: 'کاریابی و استخدام اداری در سوئد؛ آگهی‌های منشی، هماهنگی امور اداری و پشتیبانی دفتر.',
}

const CLASSIFIED_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  housing: 'آگهی‌های مسکن و اجاره خانه در سوئد؛ اجاره آپارتمان، اتاق و هم‌خانه برای ایرانیان در شهرهای سوئد.',
  market: 'آگهی‌های خرید و فروش ایرانیان در سوئد؛ خودرو، لوازم منزل، وسایل برقی و کالاهای نو و دست‌دوم.',
  services: 'نیازمندی‌ها و خدمات ایرانیان در سوئد؛ ترجمه، تعمیرات، نظافت، حمل‌ونقل و خدمات تخصصی فارسی‌زبان.',
  education: 'آگهی‌های آموزش و کلاس در سوئد؛ تدریس خصوصی زبان سوئدی، موسیقی، دروس مدرسه و دوره‌های مهارتی.',
  events: 'رویدادها و دورهمی‌های ایرانیان در سوئد؛ برنامه‌های فرهنگی، کنسرت، نشست‌ها و گردهمایی‌های فارسی‌زبانان.',
  'lost-found': 'آگهی‌های گمشده و پیداشده در سوئد؛ اطلاع‌رسانی مدارک، کلید، حیوانات خانگی و وسایل پیداشده.',
  other: 'سایر آگهی‌ها و نیازمندی‌های ایرانیان در سوئد؛ درخواست‌ها و پیشنهادهای گوناگون جامعه فارسی‌زبان.',
}

const BUSINESS_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  accounting: 'کسب‌وکارهای ایرانی حسابداری و مالی در سوئد؛ معرفی حسابداران، مشاوران مالیاتی و دفاتر ثبت شرکت فارسی‌زبان.',
  restaurant: 'رستوران‌ها و کافه‌های ایرانی در سوئد؛ معرفی رستوران‌های سنتی، کترینگ و شیرینی‌پزی‌های فارسی‌زبان.',
  construction: 'شرکت‌های ایرانی ساختمان و تعمیرات در سوئد؛ پیمانکاری بازسازی، نقاشی، لوله‌کشی و خدمات فنی.',
  education: 'مراکز آموزش و زبان ایرانی در سوئد؛ آموزشگاه‌های زبان سوئدی و فارسی، موسیقی و دوره‌های تخصصی.',
  health: 'پزشکان، دندان‌پزشکان و مراکز بهداشت و درمان ایرانی در سوئد؛ نشانی مطب‌ها و راه‌های دریافت نوبت.',
  beauty: 'آرایشگاه‌ها و سالن‌های زیبایی ایرانی در سوئد؛ معرفی خدمات پوست، مو و زیبایی در شهرهای سوئد.',
  transport: 'خدمات حمل‌ونقل و باربری ایرانی در سوئد؛ اسباب‌کشی، جابه‌جایی بار و خدمات لجستیکی فارسی‌زبان.',
  it: 'شرکت‌ها و متخصصان ایرانی IT و دیجیتال در سوئد؛ طراحی وب، توسعه نرم‌افزار و مشاوره فناوری.',
  retail: 'فروشگاه‌ها و سوپرمارکت‌های ایرانی در سوئد؛ خرید مواد غذایی ایرانی، محصولات فرهنگی و فروشگاه‌های آنلاین.',
  other: 'سایر کسب‌وکارها و خدمات ایرانی در سوئد؛ معرفی مشاغل و ارائه‌دهندگان خدمات فارسی‌زبان با راه‌های تماس.',
}

const LIST_COPY: Record<ListSection, SectionCopy> = {
  news: {
    title: 'اخبار سوئد به فارسی',
    categoryTitle: (label) => `اخبار ${label}`,
    description:
      'اخبار سوئد به فارسی؛ پوشش روزانه خبرهای مهاجرت و اقامت، قوانین، اقتصاد، بازار کار و زندگی در سوئد با ذکر منبع اصلی.',
    categoryDescription: (label) => {
      const slug = slugByLabel(NEWS_CATEGORIES, label)
      const intro = newsCategoryIntro(slug)?.[0]
      if (intro) return intro
      return `تازه‌ترین اخبار ${label} در سوئد به فارسی؛ خلاصه خبرهای مهم و تحولات مرتبط با جامعه ایرانی همراه با لینک منبع اصلی.`
    },
  },
  jobs: {
    title: 'کاریابی و استخدام در سوئد',
    categoryTitle: (label) => `کاریابی و استخدام ${label} در سوئد`,
    description:
      'کاریابی و استخدام در سوئد برای فارسی‌زبانان؛ جدیدترین آگهی‌های شغلی تمام‌وقت، پاره‌وقت و دورکاری از کارفرمایان ایرانی و شرکت‌های سوئدی.',
    categoryDescription: (label) => {
      const slug = slugByLabel(JOB_CATEGORIES, label)
      return (
        (slug ? JOB_CATEGORY_DESCRIPTIONS[slug] : undefined) ??
        `فرصت‌های کاریابی و استخدام ${label} در سوئد برای فارسی‌زبانان؛ مشاهده آگهی‌های فعال، شرایط همکاری و راه ارسال درخواست.`
      )
    },
  },
  classifieds: {
    title: 'آگهی‌ها و نیازمندی‌های ایرانیان سوئد',
    categoryTitle: (label) => `آگهی‌ها و نیازمندی‌های ${label} در سوئد`,
    description:
      'آگهی‌ها و نیازمندی‌های ایرانیان سوئد؛ مسکن و اجاره خانه، خودرو، خدمات، آموزش و خرید و فروش لوازم به فارسی.',
    categoryDescription: (label) => {
      const slug = slugByLabel(CLASSIFIED_CATEGORIES, label)
      return (
        (slug ? CLASSIFIED_CATEGORY_DESCRIPTIONS[slug] : undefined) ??
        `آگهی‌ها و نیازمندی‌های ${label} ایرانیان در سوئد؛ ثبت و مشاهده آگهی‌های تازه با اطلاعات تماس مستقیم.`
      )
    },
  },
  businesses: {
    title: 'کسب‌وکارهای ایرانی در سوئد',
    categoryTitle: (label) => `کسب‌وکارهای ایرانی ${label} در سوئد`,
    description:
      'معرفی کسب‌وکارهای ایرانی در سوئد؛ دایرکتوری رستوران‌ها، فروشگاه‌ها، خدمات فنی، پزشکی، حقوقی و شرکت‌های فارسی‌زبان با راه‌های تماس.',
    categoryDescription: (label) => {
      const slug = slugByLabel(BUSINESS_CATEGORIES, label)
      return (
        (slug ? BUSINESS_CATEGORY_DESCRIPTIONS[slug] : undefined) ??
        `معرفی کسب‌وکارهای ایرانی ${label} در سوئد؛ مشاهده خدمات، شهر، وب‌سایت و راه‌های ارتباط مستقیم.`
      )
    },
  },
}

/** عنوان/توضیح فهرست؛ `categoryLabel` فقط وقتی دستهٔ URL معتبر است فرستاده می‌شود. */
export function listHead(section: ListSection, categoryLabel?: string | null): SectionHead {
  const copy = LIST_COPY[section]
  return {
    title: categoryLabel ? copy.categoryTitle(categoryLabel) : copy.title,
    description: categoryLabel ? copy.categoryDescription(categoryLabel) : copy.description,
  }
}

/** صفحهٔ اصلی همان توضیح پیش‌فرض سایت را دارد (همان متن index.html). */
export function homeHead(): SectionHead {
  return {
    title: 'اخبار سوئد به فارسی، کاریابی و کسب‌وکارهای ایرانیان',
    description: SITE_DESCRIPTION,
  }
}
