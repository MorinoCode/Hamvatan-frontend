import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import { ROUTES } from '@/config/routes'
import { useClassifiedCategories } from '@/hooks/useClassifieds'
import {
  buildListingPayload,
  emptyListingForm,
  validateListingForm,
  type ClassifiedAdPayload,
  type ListingFormValues,
  type ListingPriceType,
} from '@/lib/listingForm'
import { ApiError } from '@/services/apiClient'
import { createClassifiedAd, uploadClassifiedImage } from '@/services/listingsService'
import type { FieldErrors, ListingReceipt } from '@/types'
import './ClassifiedAdRequestForm.css'

const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

// برچسب انواع قیمت؛ ترتیبش با `LISTING_PRICE_TYPES` در lib/listingForm یکی است.
const PRICE_TYPES: { value: ListingPriceType; label: string }[] = [
  { value: 'negotiable', label: 'قابل مذاکره' },
  { value: 'fixed', label: 'قیمت ثابت' },
  { value: 'per_month', label: 'ماهانه' },
  { value: 'free', label: 'رایگان' },
]

/** برای «قابل مذاکره» و «رایگان» مبلغ معنا ندارد؛ فیلدش خالی و غیرفعال می‌شود. */
function needsAmount(priceType: ListingPriceType): boolean {
  return priceType === 'fixed' || priceType === 'per_month'
}

/**
 * دکمهٔ «درخواست ثبت آگهی» در صفحه /classifieds. فرم در یک دیالوگ باز می‌شود،
 * اطلاعات لازم را می‌گیرد و ردیف را با وضعیت «در انتظار بررسی» در classified_ads
 * ذخیره می‌کند. آگهی فقط بعد از تأیید در پنل مدیریت (تب آگهی‌های کاربران) در
 * فهرست عمومی منتشر می‌شود.
 */
export default function ClassifiedAdRequestForm() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" className="btn btn--primary" onClick={() => setOpen(true)}>
        درخواست ثبت آگهی
      </button>

      {open && <ClassifiedAdRequestDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function ClassifiedAdRequestDialog({ onClose }: { onClose: () => void }) {
  const { data: taxonomy } = useClassifiedCategories()
  const categories = taxonomy?.categories ?? []
  const locations = taxonomy?.locations ?? []

  const initialValuesWithTaxonomy = () => ({
    ...emptyListingForm('classified'),
    categorySlug: categories[0]?.slug ?? '',
  })

  const [values, setValues] = useState<ListingFormValues>(initialValuesWithTaxonomy)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<ListingReceipt | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageUploading, setImageUploading] = useState(false)

  const handleImageUpload = async (file: File) => {
    setImageUploading(true)
    try {
      const result = await uploadClassifiedImage(file)
      setImagePreview(result.url)
      setValue('imageUrl', result.url)
      if (result.width) setValue('imageWidth', String(result.width))
      if (result.height) setValue('imageHeight', String(result.height))
    } catch {
      setFormError('آپلود تصویر انجام نشد؛ لطفاً دوباره تلاش کنید.')
    } finally {
      setImageUploading(false)
    }
  }

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Client-side validation
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFieldErrors((prev) => ({ ...prev, imageUrl: 'فرمت تصویر باید JPEG، PNG یا WebP باشد.' }))
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setFieldErrors((prev) => ({ ...prev, imageUrl: 'حجم تصویر نباید بیشتر از ۲ مگابایت باشد.' }))
      return
    }

    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.imageUrl
      return next
    })
    await handleImageUpload(file)
  }

  const removeImage = () => {
    setImagePreview(null)
    setValue('imageUrl', '')
    setValue('imageWidth', '')
    setValue('imageHeight', '')
  }

  const handleClose = useCallback(() => {
    if (submitting) return
    onClose()
  }, [submitting, onClose])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [handleClose])

  const setValue = <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  const selectPriceType = (priceType: ListingPriceType) => {
    setValues((current) => ({
      ...current,
      priceType,
      priceAmount: needsAmount(priceType) ? current.priceAmount : '',
    }))
    setFieldErrors((current) => {
      if (!current.priceAmount) return current
      const next = { ...current }
      delete next.priceAmount
      return next
    })
  }

  const resetForm = () => {
    setValues(initialValuesWithTaxonomy())
    setFieldErrors({})
    setFormError(null)
    setReceipt(null)
    setImagePreview(null)
  }

  const uploadedImage = values.imageUrl
    ? {
        url: values.imageUrl,
        width: values.imageWidth ? Number(values.imageWidth) : null,
        height: values.imageHeight ? Number(values.imageHeight) : null,
      }
    : null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const errors = validateListingForm(values, uploadedImage)
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      // فرم همیشه kind='classified' است؛ buildListingPayload همان شکل API را می‌سازد
      // و فیلدهای ممتاز (status، user_id، published_at) را اصلاً نمی‌فرستد.
      const receiptResult = await createClassifiedAd(
        buildListingPayload(values, uploadedImage) as ClassifiedAdPayload,
      )
      setReceipt(receiptResult)
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields ?? {})
        setFormError(error.status === 429 ? RATE_LIMIT_MESSAGE : error.message)
      } else {
        setFormError('ثبت آگهی ممکن نشد؛ کمی بعد دوباره تلاش کنید.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="classified-request__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <div
        className="classified-request__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="classified-request-title-heading"
      >
        <header className="classified-request__head">
          <div>
            <h2 className="classified-request__title" id="classified-request-title-heading">
              درخواست ثبت آگهی متفرقه
            </h2>
            <p className="classified-request__lead">
              آگهی پس از بررسی تیم مدیریت در صفحه /classifieds منتشر می‌شود.
            </p>
          </div>
          <button
            type="button"
            className="classified-request__close"
            onClick={handleClose}
            aria-label="بستن"
            disabled={submitting}
          >
            ×
          </button>
        </header>

        {receipt ? (
          <div className="classified-request__success">
            <span className="classified-request__badge">در انتظار بررسی</span>
            <h3 className="classified-request__success-title">آگهی شما ثبت شد</h3>
            <p className="classified-request__success-text">{receipt.message}</p>

            {receipt.duplicate && (
              <FormAlert tone="info">
                این آگهی شبیه آگهی قبلی شماست و برای بررسی اولویت‌دار علامت خورد.
              </FormAlert>
            )}

            <p className="classified-request__hint">
              کد پیگیری مخصوص همین آگهی است؛ وضعیت آن بعد از تأیید یا رد به‌روز می‌شود.
            </p>

            <div className="classified-request__actions">
              <Link
                className="btn btn--primary"
                to={ROUTES.listingStatus('classified', receipt.statusToken)}
              >
                پیگیری وضعیت آگهی
              </Link>
              <button type="button" className="btn btn--ghost" onClick={resetForm}>
                ثبت آگهی دیگر
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                بستن
              </button>
            </div>
          </div>
        ) : (
          <form
            id="classified-request-form"
            className="classified-request__form"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="classified-request__full">
              <FormAlert>{formError}</FormAlert>
            </div>

            <FormField
              id="classified-request-title"
              label="عنوان آگهی"
              value={values.title}
              onChange={(event) => setValue('title', event.target.value)}
              error={fieldErrors.title}
              maxLength={120}
              placeholder="مثلاً آپارتمان دو اتاقه در سولنا"
              required
            />

            <div className="form-field">
              <label className="form-field__label" htmlFor="classified-request-category">
                دسته‌بندی
                <span className="form-field__required" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="classified-request-category"
                className="form-field__input"
                value={values.categorySlug}
                onChange={(event) => setValue('categorySlug', event.target.value)}
                aria-invalid={fieldErrors.categorySlug ? 'true' : undefined}
                required
              >
                <option value="">انتخاب دسته</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.label}
                  </option>
                ))}
              </select>
              {fieldErrors.categorySlug && (
                <p className="form-field__error">{fieldErrors.categorySlug}</p>
              )}
            </div>

            <div className="form-field">
              <label className="form-field__label" htmlFor="classified-request-city">
                شهر
              </label>
              <select
                id="classified-request-city"
                className="form-field__input"
                value={values.citySlug}
                onChange={(event) => setValue('citySlug', event.target.value)}
              >
                <option value="">بدون شهر / کل سوئد</option>
                {locations.map((city) => (
                  <option key={city.slug} value={city.slug}>
                    {city.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-field__label" htmlFor="classified-request-price-type">
                نوع قیمت
              </label>
              <select
                id="classified-request-price-type"
                className="form-field__input"
                value={values.priceType}
                onChange={(event) => selectPriceType(event.target.value as ListingPriceType)}
              >
                {PRICE_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <FormField
              id="classified-request-price"
              label="مبلغ (کرون)"
              type="number"
              value={values.priceAmount}
              onChange={(event) => setValue('priceAmount', event.target.value)}
              error={fieldErrors.priceAmount}
              inputMode="numeric"
              dir="ltr"
              disabled={!needsAmount(values.priceType)}
              hint={
                needsAmount(values.priceType)
                  ? undefined
                  : 'برای این نوع قیمت، مبلغ لازم نیست.'
              }
            />

            <FormField
              id="classified-request-contact-name"
              label="نام تماس"
              value={values.contactName}
              onChange={(event) => setValue('contactName', event.target.value)}
              error={fieldErrors.contactName}
              maxLength={120}
              required
            />

            <FormField
              id="classified-request-email"
              label="ایمیل تماس"
              type="email"
              value={values.contactEmail}
              onChange={(event) => setValue('contactEmail', event.target.value)}
              error={fieldErrors.contactEmail}
              dir="ltr"
              maxLength={254}
              placeholder="name@example.se"
              required
            />

            <FormField
              id="classified-request-phone"
              label="شماره تماس (اختیاری)"
              value={values.contactPhone}
              onChange={(event) => setValue('contactPhone', event.target.value)}
              error={fieldErrors.contactPhone}
              dir="ltr"
              maxLength={40}
              placeholder="07xxxxxxxx"
            />

            <div className="form-field">
              <label className="form-field__label" htmlFor="classifiedImage">
                تصویر آگهی
                <span className="form-field__required" aria-hidden="true">*</span>
              </label>
              {imagePreview ? (
                <div className="image-preview">
                  <img src={imagePreview} alt="پیش‌نمایش تصویر آگهی" width="200" height="150" loading="lazy" decoding="async" />
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    onClick={removeImage}
                  >
                    حذف تصویر
                  </button>
                  {imageUploading && <span className="uploading">در حال آپلود...</span>}
                </div>
              ) : (
                <input
                  type="file"
                  id="classifiedImage"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  disabled={imageUploading}
                  aria-describedby="classifiedImage-error"
                />
              )}
              {fieldErrors.imageUrl && (
                <p className="form-field__error" id="classifiedImage-error">{fieldErrors.imageUrl}</p>
              )}
            </div>

            <div className="form-field classified-request__full">
              <label className="form-field__label" htmlFor="classified-request-description">
                توضیحات آگهی
                <span className="form-field__required" aria-hidden="true">
                  *
                </span>
              </label>
              <textarea
                id="classified-request-description"
                className="form-field__input classified-request__textarea"
                value={values.description}
                onChange={(event) => setValue('description', event.target.value)}
                rows={6}
                maxLength={2000}
                aria-invalid={fieldErrors.description ? 'true' : undefined}
                required
              />
              {fieldErrors.description ? (
                <p className="form-field__error">{fieldErrors.description}</p>
              ) : (
                <p className="form-field__hint">
                  حداقل ۱۰ نویسه؛ با یک خط خالی بین پاراگراف‌ها متن در صفحه آگهی بخش‌بندی می‌شود.
                </p>
              )}
            </div>

            <div className="classified-request__actions classified-request__full">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                انصراف
              </button>
              <button type="submit" className="btn btn--primary" disabled={submitting}>
                {submitting ? 'در حال ثبت…' : 'ثبت آگهی'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
