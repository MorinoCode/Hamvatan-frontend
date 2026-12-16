import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import { JOB_TYPES } from '@/constants/categories'
import { ROUTES } from '@/config/routes'
import { useJobCategories } from '@/hooks/useJobs'
import {
  buildListingPayload,
  emptyListingForm,
  validateListingForm,
  type JobAdPayload,
  type ListingFormValues,
} from '@/lib/listingForm'
import { ApiError } from '@/services/apiClient'
import { createJobAd } from '@/services/listingsService'
import type { FieldErrors, ListingReceipt } from '@/types'
import './JobAdRequestForm.css'

const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

/**
 * دکمهٔ «درخواست ثبت آگهی» در صفحه /jobs. فرم در یک دیالوگ باز می‌شود، اطلاعات
 * لازم را می‌گیرد و ردیف را با وضعیت «در انتظار بررسی» در job_ads ذخیره می‌کند.
 * آگهی فقط بعد از تأیید در پنل مدیریت (تب آگهی‌های کاربران) در فهرست منتشر می‌شود.
 */
export default function JobAdRequestForm() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" className="btn btn--primary" onClick={() => setOpen(true)}>
        درخواست ثبت آگهی
      </button>

      {open && <JobAdRequestDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function JobAdRequestDialog({ onClose }: { onClose: () => void }) {
  const { data: taxonomy } = useJobCategories()
  const categories = taxonomy?.categories ?? []
  const locations = taxonomy?.locations ?? []

  const [values, setValues] = useState<ListingFormValues>(() => ({
    ...emptyListingForm('job'),
    // دسته پیش‌فرض خالی نمی‌ماند تا فرم با یک کلیک قابل ارسال باشد.
    categorySlug: categories[0]?.slug ?? '',
  }))
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<ListingReceipt | null>(null)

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

  const resetForm = () => {
    setValues({ ...emptyListingForm('job'), categorySlug: categories[0]?.slug ?? '' })
    setFieldErrors({})
    setFormError(null)
    setReceipt(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const errors = validateListingForm(values, null)
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      // فرم همیشه kind='job' است؛ buildListingPayload همان شکل API را می‌سازد.
      const receiptResult = await createJobAd(buildListingPayload(values, null) as JobAdPayload)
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
      className="job-request__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <div
        className="job-request__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-request-title-heading"
      >
        <header className="job-request__head">
          <div>
            <h2 className="job-request__title" id="job-request-title-heading">
              درخواست ثبت آگهی کاری
            </h2>
            <p className="job-request__lead">
              آگهی پس از بررسی تیم مدیریت در صفحه /jobs منتشر می‌شود.
            </p>
          </div>
          <button
            type="button"
            className="job-request__close"
            onClick={handleClose}
            aria-label="بستن"
            disabled={submitting}
          >
            ×
          </button>
        </header>

        {receipt ? (
          <div className="job-request__success">
            <span className="job-request__badge">در انتظار بررسی</span>
            <h3 className="job-request__success-title">آگهی شما ثبت شد</h3>
            <p className="job-request__success-text">{receipt.message}</p>

            {receipt.duplicate && (
              <FormAlert tone="info">
                این آگهی شبیه آگهی قبلی شماست و برای بررسی اولویت‌دار علامت خورد.
              </FormAlert>
            )}

            <p className="job-request__hint">
              کد پیگیری مخصوص همین آگهی است؛ وضعیت آن بعد از تأیید یا رد به‌روز می‌شود.
            </p>

            <div className="job-request__actions">
              <Link
                className="btn btn--primary"
                to={ROUTES.listingStatus('job', receipt.statusToken)}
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
          <form id="job-request-form" className="job-request__form" onSubmit={handleSubmit} noValidate>
            <div className="job-request__full">
              <FormAlert>{formError}</FormAlert>
            </div>

            <FormField
              id="job-request-title"
              label="عنوان آگهی"
              value={values.title}
              onChange={(event) => setValue('title', event.target.value)}
              error={fieldErrors.title}
              maxLength={120}
              placeholder="مثلاً برنامه‌نویس ارشد"
              required
            />

            <FormField
              id="job-request-company"
              label="نام کارفرما"
              value={values.companyName}
              onChange={(event) => setValue('companyName', event.target.value)}
              error={fieldErrors.companyName}
              maxLength={120}
              required
            />

            <div className="form-field">
              <label className="form-field__label" htmlFor="job-request-category">
                دسته‌بندی
                <span className="form-field__required" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="job-request-category"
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
              <label className="form-field__label" htmlFor="job-request-city">
                شهر
              </label>
              <select
                id="job-request-city"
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
              <label className="form-field__label" htmlFor="job-request-type">
                نوع همکاری
              </label>
              <select
                id="job-request-type"
                className="form-field__input"
                value={values.employmentType}
                onChange={(event) =>
                  setValue('employmentType', event.target.value as ListingFormValues['employmentType'])
                }
              >
                {JOB_TYPES.map((type) => (
                  <option key={type.slug} value={type.slug}>
                    {type.label}
                  </option>
                ))}
              </select>
              {fieldErrors.employmentType && (
                <p className="form-field__error">{fieldErrors.employmentType}</p>
              )}
            </div>

            <FormField
              id="job-request-email"
              label="ایمیل تماس"
              type="email"
              value={values.contactEmail}
              onChange={(event) => setValue('contactEmail', event.target.value)}
              error={fieldErrors.contactEmail}
              dir="ltr"
              maxLength={254}
              placeholder="jobs@example.se"
              required
            />

            <FormField
              id="job-request-phone"
              label="شماره تماس (اختیاری)"
              type="tel"
              value={values.contactPhone}
              onChange={(event) => setValue('contactPhone', event.target.value)}
              error={fieldErrors.contactPhone}
              dir="ltr"
              maxLength={40}
              placeholder="070-123 45 67"
            />

            <FormField
              id="job-request-apply"
              label="نشانی درخواست (اختیاری)"
              value={values.applyUrl}
              onChange={(event) => setValue('applyUrl', event.target.value)}
              error={fieldErrors.applyUrl}
              dir="ltr"
              maxLength={2048}
              placeholder="https://example.se/apply"
            />

            <FormField
              id="job-request-salary-min"
              label="حداقل حقوق (اختیاری)"
              type="number"
              value={values.salaryMin}
              onChange={(event) => setValue('salaryMin', event.target.value)}
              error={fieldErrors.salaryMin}
              inputMode="numeric"
              dir="ltr"
            />

            <FormField
              id="job-request-salary-max"
              label="حداکثر حقوق (اختیاری)"
              type="number"
              value={values.salaryMax}
              onChange={(event) => setValue('salaryMax', event.target.value)}
              error={fieldErrors.salaryMax}
              inputMode="numeric"
              dir="ltr"
            />

            <div className="form-field job-request__full">
              <label className="form-field__label" htmlFor="job-request-description">
                شرح موقعیت شغلی
                <span className="form-field__required" aria-hidden="true">
                  *
                </span>
              </label>
              <textarea
                id="job-request-description"
                className="form-field__input job-request__textarea"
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

            <div className="job-request__actions job-request__full">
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
