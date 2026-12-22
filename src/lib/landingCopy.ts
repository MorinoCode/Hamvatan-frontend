// متن صفحه‌های دسته×شهر از همان برچسب‌های فارسی و تعداد واقعی نتایج ساخته
// می‌شود؛ هیچ متن ثابت تکراری بین شهرها/دسته‌ها نمی‌ماند و شمارش فقط از
// `includeTotal=1` می‌آید (یا وقتی داده هنوز نرسیده، حذف می‌شود).
export type LandingKind = 'jobs' | 'businesses'

const number = new Intl.NumberFormat('fa-IR')

const SWEDISH_CITY_BY_LABEL: Record<string, string> = {
  استکهلم: 'Stockholm',
  گوتنبرگ: 'Göteborg',
  مالمو: 'Malmö',
  اوپسالا: 'Uppsala',
  وستروس: 'Västerås',
  'اوره‌برو': 'Örebro',
  لینشوپینگ: 'Linköping',
  هلسینگبورگ: 'Helsingborg',
  یونشوپینگ: 'Jönköping',
  نورکوپینگ: 'Norrköping',
}

function cityWithSwedish(cityLabel: string): string {
  const sv = SWEDISH_CITY_BY_LABEL[cityLabel]
  return sv ? `${cityLabel} (${sv})` : cityLabel
}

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
    ? `کاریابی و استخدام ${categoryLabel} در ${cityLabel}`
    : `کسب‌وکارهای ایرانی ${categoryLabel} در ${cityLabel}`
}

export function landingMetaDescription({
  kind,
  cityLabel,
  categoryLabel,
  total,
}: LandingCopyInput): string {
  const cityDisplay = cityWithSwedish(cityLabel)
  if (kind === 'jobs') {
    return total === undefined
      ? `فرصت‌های کاریابی و استخدام ${categoryLabel} در ${cityDisplay} برای فارسی‌زبانان؛ جدیدترین آگهی‌های شغلی با جزئیات کارفرما و راه درخواست.`
      : `${number.format(total)} آگهی فعال کاریابی و استخدام ${categoryLabel} در ${cityDisplay}؛ تازه‌ترین فرصت‌های شغلی با جزئیات کارفرما و راه درخواست.`
  }
  return total === undefined
    ? `معرفی کسب‌وکارهای ایرانی ${categoryLabel} در ${cityDisplay}؛ نشانی، وب‌سایت و راه‌های ارتباط مستقیم.`
    : `${number.format(total)} کسب‌وکار ایرانی ${categoryLabel} در ${cityDisplay}؛ معرفی خدمات، راه ارتباط و وب‌سایت.`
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
  const cityDisplay = cityWithSwedish(cityLabel)
  if (kind === 'jobs') {
    if (total === 0) {
      return `هنوز آگهی فعالی در دستهٔ ${categoryLabel} برای کار در ${cityDisplay} ثبت نشده است. فهرست کامل آگهی‌های کاری را ببینید یا کمی بعد دوباره سر بزنید.`
    }
    const count =
      total === undefined
        ? 'آگهی‌های فعال'
        : `${number.format(total)} آگهی فعال`
    return `دنبال کار در ${cityDisplay} هستید؟ این صفحه ${count} «کاریابی و استخدام ${categoryLabel} در ${cityLabel}» را از کارفرمایان فارسی‌زبان و سوئدی نشان می‌دهد و با انتشار آگهی تازه به‌روز می‌شود.${sample ? ` جدیدترین آگهی این صفحه از «${sample}» است.` : ''}`
  }

  if (total === 0) {
    return `هنوز کسب‌وکاری در دستهٔ ${categoryLabel} در ${cityDisplay} معرفی نشده است. فهرست کامل کسب‌وکارها را ببینید یا کمی بعد دوباره سر بزنید.`
  }
  const count =
    total === undefined
      ? 'کسب‌وکارهای معرفی‌شده'
      : `${number.format(total)} کسب‌وکار معرفی‌شده`
  return `اگر دنبال ${categoryLabel} ایرانی در ${cityDisplay} هستید، ${count} در این دسته و شهر در دسترس است. هر پروفایل شامل معرفی، راه ارتباط و در صورت ثبت، نشانی وب‌سایت است.${sample ? ` جدیدترین پروفایل این صفحه «${sample}» است.` : ''}`
}
