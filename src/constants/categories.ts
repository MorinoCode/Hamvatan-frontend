// فهرست‌های مرجع؛ بعداً از API/کشور گرفته می‌شوند اما برای UI و فیلترها
// یک منبع واحد لازم است تا برچسب‌ها همه‌جا یکسان باشند.

export interface CategoryOption {
  slug: string
  label: string
}

export const NEWS_CATEGORIES: CategoryOption[] = [
  { slug: 'migration', label: 'مهاجرت و اقامت' },
  { slug: 'rules', label: 'قوانین و مقررات' },
  { slug: 'economy', label: 'اقتصاد و بازار کار' },
  { slug: 'society', label: 'جامعه و رویدادها' },
  { slug: 'guides', label: 'راهنمای زندگی در سوئد' },
]

export const JOB_CATEGORIES: CategoryOption[] = [
  { slug: 'it', label: 'IT و برنامه‌نویسی' },
  { slug: 'sales', label: 'فروش و بازاریابی' },
  { slug: 'restaurant', label: 'رستوران و کافه' },
  { slug: 'construction', label: 'ساختمان و تعمیرات' },
  { slug: 'transport', label: 'حمل‌ونقل' },
  { slug: 'finance', label: 'حسابداری و مالی' },
  { slug: 'health', label: 'بهداشت و مراقبت' },
  { slug: 'education', label: 'آموزش' },
  { slug: 'office', label: 'اداری' },
]

export const JOB_TYPES: CategoryOption[] = [
  { slug: 'full-time', label: 'تمام‌وقت' },
  { slug: 'part-time', label: 'پاره‌وقت' },
  { slug: 'remote', label: 'دورکاری' },
  { slug: 'internship', label: 'کارآموزی' },
  { slug: 'temporary', label: 'موقت' },
]

export const CLASSIFIED_CATEGORIES: CategoryOption[] = [
  { slug: 'housing', label: 'مسکن' },
  { slug: 'market', label: 'خرید و فروش' },
  { slug: 'services', label: 'خدمات' },
  { slug: 'education', label: 'آموزش و کلاس' },
  { slug: 'events', label: 'رویداد و دورهمی' },
  { slug: 'lost-found', label: 'گمشده / پیدا‌شده' },
  { slug: 'other', label: 'سایر' },
]

// باید با business_categories در backend/db/seed.sql هم‌نام باشد؛ برچسب نمایشی
// از API (categoryLabel) می‌آید و این فهرست برای فیلترها و لینک‌های ثابت است.
export const BUSINESS_CATEGORIES: CategoryOption[] = [
  { slug: 'accounting', label: 'حسابداری و مالی' },
  { slug: 'restaurant', label: 'رستوران و کافه' },
  { slug: 'construction', label: 'ساختمان و تعمیرات' },
  { slug: 'education', label: 'آموزش و زبان' },
  { slug: 'health', label: 'بهداشت و درمان' },
  { slug: 'beauty', label: 'زیبایی و آرایش' },
  { slug: 'transport', label: 'حمل‌ونقل' },
  { slug: 'it', label: 'IT و دیجیتال' },
  { slug: 'retail', label: 'خرید و فروش' },
  { slug: 'other', label: 'سایر خدمات' },
]

// باید با locations در backend/db/seed.sql هم‌نام باشد؛ پنل مدیریت همین فهرست را
// از API می‌گیرد، پس شهر تازه در فرم‌های سایت هم باید اینجا اضافه شود.
export const CITIES: CategoryOption[] = [
  { slug: 'stockholm', label: 'استکهلم' },
  { slug: 'goteborg', label: 'گوتنبرگ' },
  { slug: 'malmo', label: 'مالمو' },
  { slug: 'uppsala', label: 'اوپسالا' },
  { slug: 'vasteras', label: 'وستروس' },
  { slug: 'orebro', label: 'اوره‌برو' },
  { slug: 'linkoping', label: 'لینشوپینگ' },
  { slug: 'helsingborg', label: 'هلسینگبورگ' },
  { slug: 'jonkoping', label: 'یونشوپینگ' },
  { slug: 'norrkoping', label: 'نورکوپینگ' },
]

export function findLabel<T extends { slug: string; label: string }>(
  list: readonly T[],
  slug?: string | null,
  fallback = '',
): string {
  return list.find((item) => item.slug === slug)?.label ?? fallback
}
