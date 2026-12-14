// قواعد و ساخت payload فرم تماس تبلیغات — بدون هیچ import تا هم در مرورگر و
// هم در تست Node (`--experimental-strip-types`) قابل استفاده باشد.
// این فایل آینه قرارداد `POST /api/ad-requests` است: کاربر فقط اطلاعات تماس
// می‌فرستد و جایگاه/قالب آگهی بعد از تماس در پنل تعیین می‌شود.

export interface AdRequestFormValues {
  companyName: string
  contactName: string
  contactPhone: string
  contactEmail: string
  message: string
}

export type AdRequestFormErrors = Record<string, string>

export const AD_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const AD_PHONE_PATTERN = /^[+\d][\d\s()-]{5,31}$/

function trimmedLength(value: string): number {
  return value.trim().length
}

/**
 * همان اعتبارسنجی سرور، پیش از ارسال. حداقل یکی از تلفن یا ایمیل باید پر باشد.
 * خطاها با نام فیلد برمی‌گردند تا دقیقاً مثل پاسخ ۴۲۲ سرور نمایش داده شوند.
 */
export function validateAdRequestForm(values: AdRequestFormValues): AdRequestFormErrors {
  const errors: AdRequestFormErrors = {}

  if (trimmedLength(values.companyName) < 2) {
    errors.advertiserName = 'نام شرکت را وارد کنید'
  } else if (trimmedLength(values.companyName) > 120) {
    errors.advertiserName = 'حداکثر ۱۲۰ نویسه مجاز است'
  }

  if (trimmedLength(values.contactName) < 2) {
    errors.contactName = 'نام را وارد کنید'
  } else if (trimmedLength(values.contactName) > 120) {
    errors.contactName = 'حداکثر ۱۲۰ نویسه مجاز است'
  }

  const phone = values.contactPhone.trim()
  // الگوی بالا خودش سقف ۳۲ نویسه را دارد؛ شاخهٔ «طولانی‌تر از حد» بعد از آن
  // هرگز اجرا نمی‌شد و حذف شد.
  if (phone && !AD_PHONE_PATTERN.test(phone)) {
    errors.contactPhone = 'شماره تماس معتبر نیست'
  }

  const email = values.contactEmail.trim().toLowerCase()
  if (email && (email.length < 6 || email.length > 254 || !AD_EMAIL_PATTERN.test(email))) {
    errors.contactEmail = 'ایمیل معتبر نیست'
  }

  if (!phone && !email) {
    errors.contactPhone = 'شماره تلفن یا ایمیل را وارد کنید'
  }

  if (values.message.trim().length > 1000) {
    errors.message = 'حداکثر ۱۰۰۰ نویسه مجاز است'
  }

  return errors
}

function optionalText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/** payload نرمال‌شده: فیلدهای خالی `null` می‌شوند، نه رشتهٔ خالی. */
export function buildAdRequestPayload(values: AdRequestFormValues): {
  advertiserName: string
  contactName: string
  contactEmail: string | null
  contactPhone: string | null
  message: string | null
} {
  return {
    advertiserName: values.companyName.trim(),
    contactName: values.contactName.trim(),
    contactEmail: values.contactEmail.trim() ? values.contactEmail.trim().toLowerCase() : null,
    contactPhone: optionalText(values.contactPhone),
    message: optionalText(values.message),
  }
}
