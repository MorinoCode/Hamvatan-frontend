// متن صفحه‌های دسته×شهر از همان برچسب‌های فارسی و تعداد واقعی نتایج ساخته
// می‌شود؛ هیچ متن ثابت تکراری بین شهرها/دسته‌ها نمی‌ماند و شمارش فقط از
// `includeTotal=1` می‌آید (یا وقتی داده هنوز نرسیده، حذف می‌شود).
export type LandingKind = 'jobs' | 'businesses'

const number = new Intl.NumberFormat('fa-IR')

interface LandingCopyInput {
  kind: LandingKind
  cityLabel: string
  categoryLabel: string
  /** تعداد کل نتایج؛ `undefined` یعنی هنوز از API نرسیده است. */
  total?: number
  /** نام یک نمونهٔ واقعی از همان صفحه، برای یکتاشدن متن. */
  sample?: string
}

export function landingTitle(kind: LandingKind, cityLabel: string, categoryLabel: string): string {
  return kind === 'jobs'
    ? `کار در ${cityLabel} در دستهٔ ${categoryLabel}`
    : `کسب‌وکارهای ${categoryLabel} در ${cityLabel}`
}

export function landingMetaDescription({
  kind,
  cityLabel,
  categoryLabel,
  total,
}: LandingCopyInput): string {
  if (kind === 'jobs') {
    return total === undefined
      ? `آگهی‌های فعال برای کار در ${cityLabel} در دستهٔ ${categoryLabel}؛ فرصت‌های شغلی تازه برای فارسی‌زبانان.`
      : `${number.format(total)} آگهی فعال برای کار در ${cityLabel} در دستهٔ ${categoryLabel}؛ تازه‌ترین فرصت‌های شغلی با جزئیات کارفرما و راه درخواست.`
  }
  return total === undefined
    ? `کسب‌وکارهای ${categoryLabel} در ${cityLabel}؛ معرفی و راه ارتباط با کسب‌وکارهای ایرانی.`
    : `${number.format(total)} کسب‌وکار ${categoryLabel} در ${cityLabel}؛ معرفی، راه ارتباط و وب‌سایت کسب‌وکارهای ایرانی.`
}

/**
 * عنوان/توضیح/robots صفحهٔ دسته×شهر؛ همان چیزی که سرور هم برای همین URL
 * می‌سازد. صفحه‌ای که هنوز محتوایی ندارد ۴۰۴ و noindex می‌شود.
 */
export function landingHead({
  kind,
  cityLabel,
  categoryLabel,
  total,
}: LandingCopyInput): { title: string; description: string; noindex: boolean } {
  const title = landingTitle(kind, cityLabel, categoryLabel)
  if (total === 0) {
    return {
      title: `${title} — پیدا نشد`,
      description: `هنوز محتوایی در دستهٔ ${categoryLabel} برای ${cityLabel} ثبت نشده است.`,
      noindex: true,
    }
  }
  return {
    title,
    description: landingMetaDescription({ kind, cityLabel, categoryLabel, total }),
    noindex: false,
  }
}

export function landingIntro({
  kind,
  cityLabel,
  categoryLabel,
  total,
  sample,
}: LandingCopyInput): string {
  if (kind === 'jobs') {
    if (total === 0) {
      return `هنوز آگهی فعالی در دستهٔ ${categoryLabel} برای کار در ${cityLabel} ثبت نشده است. فهرست کامل آگهی‌های کاری را ببینید یا کمی بعد دوباره سر بزنید.`
    }
    const count =
      total === undefined
        ? 'آگهی‌های فعال'
        : `${number.format(total)} آگهی فعال`
    return `دنبال کار در ${cityLabel} هستید؟ این صفحه ${count} برای «کار در ${cityLabel} در دستهٔ ${categoryLabel}» را از کارفرمایان فارسی‌زبان و سوئدی نشان می‌دهد و با انتشار آگهی تازه به‌روز می‌شود.${sample ? ` جدیدترین آگهی این صفحه از «${sample}» است.` : ''}`
  }

  if (total === 0) {
    return `هنوز کسب‌وکاری در دستهٔ ${categoryLabel} در ${cityLabel} معرفی نشده است. فهرست کامل کسب‌وکارها را ببینید یا کمی بعد دوباره سر بزنید.`
  }
  const count =
    total === undefined
      ? 'کسب‌وکارهای معرفی‌شده'
      : `${number.format(total)} کسب‌وکار معرفی‌شده`
  return `اگر دنبال ${categoryLabel} ایرانی در ${cityLabel} هستید، ${count} در این دسته و شهر در دسترس است. هر پروفایل شامل معرفی، راه ارتباط و در صورت ثبت، نشانی وب‌سایت است.${sample ? ` جدیدترین پروفایل این صفحه «${sample}» است.` : ''}`
}
