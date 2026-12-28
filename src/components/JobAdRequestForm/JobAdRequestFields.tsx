import type { FormEvent } from 'react'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import { JOB_TYPES } from '@/constants/categories'
import type { ListingFormValues } from '@/lib/listingForm'
import type { FieldErrors } from '@/types'

interface OptionItem {
  slug: string
  label: string
}

interface JobAdRequestFieldsProps {
  values: ListingFormValues
  fieldErrors: FieldErrors
  formError: string | null
  categories: OptionItem[]
  locations: OptionItem[]
  submitting: boolean
  onSetValue: <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export default function JobAdRequestFields({
  values,
  fieldErrors,
  formError,
  categories,
  locations,
  submitting,
  onSetValue,
  onClose,
  onSubmit,
}: JobAdRequestFieldsProps) {
  return (
    <form id="job-request-form" className="job-request__form" onSubmit={onSubmit} noValidate>
      <div className="job-request__full">
        <FormAlert>{formError}</FormAlert>
      </div>

      <FormField
        id="job-request-title"
        label="عنوان آگهی"
        value={values.title}
        onChange={(event) => onSetValue('title', event.target.value)}
        error={fieldErrors.title}
        maxLength={120}
        placeholder="مثلاً برنامه‌نویس ارشد"
        required
      />

      <FormField
        id="job-request-company"
        label="نام کارفرما"
        value={values.companyName}
        onChange={(event) => onSetValue('companyName', event.target.value)}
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
          onChange={(event) => onSetValue('categorySlug', event.target.value)}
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
        {fieldErrors.categorySlug && <p className="form-field__error">{fieldErrors.categorySlug}</p>}
      </div>

      <div className="form-field">
        <label className="form-field__label" htmlFor="job-request-city">
          شهر
        </label>
        <select
          id="job-request-city"
          className="form-field__input"
          value={values.citySlug}
          onChange={(event) => onSetValue('citySlug', event.target.value)}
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
            onSetValue('employmentType', event.target.value as ListingFormValues['employmentType'])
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
        onChange={(event) => onSetValue('contactEmail', event.target.value)}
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
        onChange={(event) => onSetValue('contactPhone', event.target.value)}
        error={fieldErrors.contactPhone}
        dir="ltr"
        maxLength={40}
        placeholder="070-123 45 67"
      />

      <FormField
        id="job-request-apply"
        label="نشانی درخواست (اختیاری)"
        value={values.applyUrl}
        onChange={(event) => onSetValue('applyUrl', event.target.value)}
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
        onChange={(event) => onSetValue('salaryMin', event.target.value)}
        error={fieldErrors.salaryMin}
        inputMode="numeric"
        dir="ltr"
      />

      <FormField
        id="job-request-salary-max"
        label="حداکثر حقوق (اختیاری)"
        type="number"
        value={values.salaryMax}
        onChange={(event) => onSetValue('salaryMax', event.target.value)}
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
          onChange={(event) => onSetValue('description', event.target.value)}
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
        <button type="button" className="btn btn--ghost" onClick={onClose} disabled={submitting}>
          انصراف
        </button>
        <button type="submit" className="btn btn--primary" disabled={submitting}>
          {submitting ? 'در حال ثبت…' : 'ثبت آگهی'}
        </button>
      </div>
    </form>
  )
}
