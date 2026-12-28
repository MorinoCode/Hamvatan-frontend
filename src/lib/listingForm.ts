// اعتبارسنجی و ساخت payload فرم ثبت آگهی (متفرقه/کاری) — بدون import تا هم در
// مرورگر و هم در تست Node با `--experimental-strip-types` قابل استفاده باشد.
// قواعد عمداً آینه‌ی `backend/src/lib/listingSubmission.js` و اسکیمای مسیرهاست.

export type ListingKind = 'classified' | 'job'
export type ListingPriceType = 'fixed' | 'negotiable' | 'free' | 'per_month'
export type ListingEmploymentType = 'full-time' | 'part-time' | 'remote' | 'internship' | 'temporary'

export const LISTING_PRICE_TYPES: ListingPriceType[] = ['fixed', 'negotiable', 'free', 'per_month']
export const LISTING_EMPLOYMENT_TYPES: ListingEmploymentType[] = [
  'full-time',
  'part-time',
  'remote',
  'internship',
  'temporary',
]

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

export interface ListingFormValues {
  kind: ListingKind
  title: string
  description: string
  categorySlug: string
  citySlug: string
  priceType: ListingPriceType
  priceAmount: string
  contactName: string
  contactEmail: string
  contactPhone: string
  companyName: string
  employmentType: ListingEmploymentType
  applyUrl: string
  salaryMin: string
  salaryMax: string
  imageUrl: string
  imageWidth: string
  imageHeight: string
}

export interface ListingFormImage {
  url: string
  width: number | null
  height: number | null
}

export type ListingFormErrors = Record<string, string>

export interface ClassifiedAdPayload {
  title: string
  description: string
  categorySlug: string
  citySlug: string | null
  priceType: ListingPriceType
  priceAmount: number | null
  contactName: string
  contactEmail: string
  contactPhone: string | null
  imageUrl: string | null
  imageWidth: number | null
  imageHeight: number | null
  images?: ListingFormImage[]
}

// در ویرایش آگهی متفرقه، تصویر اختیاری است: نبود فیلدها یعنی حفظ تصویر فعلی،
// `imageUrl: null` یعنی حذف تصویر، و رشته/آرایه یعنی جایگزینی با تصویر جدید.
export type ClassifiedAdEditPayload = Omit<
  ClassifiedAdPayload,
  'imageUrl' | 'imageWidth' | 'imageHeight' | 'images'
> & {
  imageUrl?: string | null
  imageWidth?: number | null
  imageHeight?: number | null
  images?: ListingFormImage[]
}

export interface JobAdPayload {
  title: string
  description: string
  categorySlug: string
  citySlug: string | null
  employmentType: ListingEmploymentType
  companyName: string
  contactEmail: string
  contactPhone: string | null
  applyUrl: string | null
  salaryMin: number | null
  salaryMax: number | null
}

export function emptyListingForm(kind: ListingKind): ListingFormValues {
  return {
    kind,
    title: '',
    description: '',
    categorySlug: '',
    citySlug: '',
    priceType: 'negotiable',
    priceAmount: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    companyName: '',
    employmentType: 'full-time',
    applyUrl: '',
    salaryMin: '',
    salaryMax: '',
    imageUrl: '',
    imageWidth: '',
    imageHeight: '',
  }
}

/** ارقام فارسی/عربی و جداکننده‌ها را به عدد لاتین تبدیل می‌کند. */
export function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (char) => {
    const persian = PERSIAN_DIGITS.indexOf(char)
    return String(persian >= 0 ? persian : ARABIC_DIGITS.indexOf(char))
  })
}

/** رشته مبلغ → عدد یا null؛ `undefined` یعنی ورودی نامعتبر است. */
export function parseMoney(value: string): number | null | undefined {
  const trimmed = normalizeDigits(value).replace(/[,\s٬]/g, '').trim()
  if (!trimmed) return null
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return undefined
  const amount = Number(trimmed)
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) return undefined
  return amount
}

function lengthOf(value: string): number {
  return value.trim().length
}

export function validateListingForm(
  values: ListingFormValues,
  image: ListingFormImage | null,
): ListingFormErrors {
  const errors: ListingFormErrors = {}

  if (lengthOf(values.title) < 3) errors.title = 'عنوان باید حداقل ۳ نویسه باشد'
  else if (lengthOf(values.title) > 120) errors.title = 'عنوان حداکثر ۱۲۰ نویسه است'

  if (lengthOf(values.description) < 10) errors.description = 'توضیحات باید حداقل ۱۰ نویسه باشد'
  else if (lengthOf(values.description) > 2000) errors.description = 'توضیحات حداکثر ۲۰۰۰ نویسه است'

  if (!values.categorySlug) errors.categorySlug = 'دسته‌بندی را انتخاب کنید'

  if (values.kind === 'classified') {
    if (lengthOf(values.contactName) < 2) errors.contactName = 'نام تماس را وارد کنید'
    else if (lengthOf(values.contactName) > 120) errors.contactName = 'نام تماس حداکثر ۱۲۰ نویسه است'


    const amount = parseMoney(values.priceAmount)
    if (amount === undefined) {
      errors.priceAmount = 'مبلغ معتبر نیست'
    } else if (values.priceType === 'free' || values.priceType === 'negotiable') {
      if (amount !== null) errors.priceAmount = 'برای این نوع قیمت، مبلغ را خالی بگذارید'
    } else if (amount === null || amount <= 0) {
      errors.priceAmount = 'برای قیمت ثابت یا ماهانه، مبلغ را وارد کنید'
    }

    if (image?.url && (!image.width || !image.height)) {
      errors.imageWidth = 'برای تصویر، عرض و ارتفاع لازم است'
    }
  } else {
    if (lengthOf(values.companyName) < 2) errors.companyName = 'نام کارفرما را وارد کنید'
    else if (lengthOf(values.companyName) > 120) errors.companyName = 'نام کارفرما حداکثر ۱۲۰ نویسه است'

    if (!LISTING_EMPLOYMENT_TYPES.includes(values.employmentType)) {
      errors.employmentType = 'نوع همکاری معتبر نیست'
    }

    const applyUrl = values.applyUrl.trim()
    if (applyUrl && !HTTP_URL_PATTERN.test(applyUrl)) {
      errors.applyUrl = 'نشانی درخواست باید با http:// یا https:// شروع شود'
    } else if (applyUrl.length > 2048) {
      errors.applyUrl = 'نشانی درخواست طولانی‌تر از حد مجاز است'
    }

    const salaryMin = parseMoney(values.salaryMin)
    const salaryMax = parseMoney(values.salaryMax)
    if (salaryMin === undefined) errors.salaryMin = 'حداقل حقوق معتبر نیست'
    if (salaryMax === undefined) errors.salaryMax = 'حداکثر حقوق معتبر نیست'
    if (
      salaryMin !== undefined &&
      salaryMax !== undefined &&
      salaryMin !== null &&
      salaryMax !== null &&
      salaryMin > salaryMax
    ) {
      errors.salaryMin = 'حداقل حقوق نباید بیشتر از حداکثر باشد'
    }
  }

  if (lengthOf(values.contactPhone) > 40) errors.contactPhone = 'شماره تماس حداکثر ۴۰ نویسه است'

  const email = values.contactEmail.trim().toLowerCase()
  if (email.length < 6 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.contactEmail = 'ایمیل معتبر نیست'
  }

  return errors
}

function optionalText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/**
 * payload نرمال‌شده و دقیقاً همان شکل که سرور انتظار دارد: فیلدهای بی‌ربط به نوع
 * آگهی فرستاده نمی‌شوند، مبلغ خالی `null` است و ایمیل lowercase می‌شود.
 */
export function buildListingPayload(
  values: ListingFormValues,
  image: ListingFormImage | null,
): ClassifiedAdPayload | JobAdPayload {
  if (values.kind === 'classified') {
    const amount = parseMoney(values.priceAmount)
    const withImage = Boolean(image?.url)

    return {
      title: values.title.trim(),
      description: values.description.trim(),
      categorySlug: values.categorySlug,
      citySlug: optionalText(values.citySlug),
      priceType: values.priceType,
      priceAmount: typeof amount === 'number' ? amount : null,
      contactName: values.contactName.trim(),
      contactEmail: values.contactEmail.trim().toLowerCase(),
      contactPhone: optionalText(values.contactPhone),
      imageUrl: withImage ? image!.url : null,
      imageWidth: withImage ? (image!.width ?? null) : null,
      imageHeight: withImage ? (image!.height ?? null) : null,
    }
  }

  const salaryMin = parseMoney(values.salaryMin)
  const salaryMax = parseMoney(values.salaryMax)

  return {
    title: values.title.trim(),
    description: values.description.trim(),
    categorySlug: values.categorySlug,
    citySlug: optionalText(values.citySlug),
    employmentType: values.employmentType,
    companyName: values.companyName.trim(),
    contactEmail: values.contactEmail.trim().toLowerCase(),
    contactPhone: optionalText(values.contactPhone),
    applyUrl: optionalText(values.applyUrl),
    salaryMin: typeof salaryMin === 'number' ? salaryMin : null,
    salaryMax: typeof salaryMax === 'number' ? salaryMax : null,
  }
}
