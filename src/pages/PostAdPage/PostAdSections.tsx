import type { ChangeEvent, ReactNode } from 'react'
import FormField from '@/components/FormField/FormField'
import FormSection from '@/components/FormSection/FormSection'
import MultiImageUploader from '@/components/MultiImageUploader/MultiImageUploader'
import { JOB_TYPES } from '@/constants/categories'
import type {
  ListingEmploymentType,
  ListingFormImage,
  ListingFormValues,
  ListingPriceType,
} from '@/lib/listingForm'

export function TextAreaField({
  id,
  label,
  value,
  onChange,
  error,
  required,
  rows,
}: {
  id: string
  label: string
  value: string
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void
  error?: string
  required?: boolean
  rows?: number
}) {
  const errorId = error ? `${id}-error` : undefined
  const describedBy = errorId ?? `${id}-hint`

  return (
    <div className={`form-field ${error ? 'form-field--invalid' : ''}`}>
      <label className="form-field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="form-field__required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <textarea
        id={id}
        className={`form-field__input ${error ? 'form-field__input--invalid' : ''}`}
        value={value}
        onChange={onChange}
        required={required}
        rows={rows}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
      />
      {errorId && (
        <p className="form-field__error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  )
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  error,
  required,
  children,
}: {
  id: string
  label: string
  value: string
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void
  error?: string
  required?: boolean
  children: ReactNode
}) {
  const errorId = error ? `${id}-error` : undefined
  const describedBy = errorId ?? `${id}-hint`

  return (
    <div className={`form-field ${error ? 'form-field--invalid' : ''}`}>
      <label className="form-field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="form-field__required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <select
        id={id}
        className={`form-field__input ${error ? 'form-field__input--invalid' : ''}`}
        value={value}
        onChange={onChange}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
      >
        {children}
      </select>
      {errorId && (
        <p className="form-field__error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  )
}

interface SectionCommonProps {
  values: ListingFormValues
  fieldErrors: Record<string, string>
  setValue: <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => void
}

export function PostAdJobSection({ values, fieldErrors, setValue }: SectionCommonProps) {
  return (
    <FormSection title="جزئیات آگهی کاری" description="کارفرما، نوع همکاری و راه درخواست.">
      <div className="form-grid">
        <FormField
          id="companyName"
          label="نام کارفرما"
          value={values.companyName}
          onChange={(event) => setValue('companyName', event.target.value)}
          error={fieldErrors.companyName}
          required
          maxLength={120}
        />
        <SelectField
          id="employmentType"
          label="نوع همکاری"
          value={values.employmentType as ListingEmploymentType}
          onChange={(event) =>
            setValue('employmentType', event.target.value as ListingEmploymentType)
          }
          error={fieldErrors.employmentType}
          required
        >
          {JOB_TYPES.map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.label}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="form-grid">
        <FormField
          id="contactEmail"
          label="ایمیل تماس"
          type="email"
          value={values.contactEmail}
          onChange={(event) => setValue('contactEmail', event.target.value)}
          error={fieldErrors.contactEmail}
          dir="ltr"
          required
        />
        <FormField
          id="jobContactPhone"
          label="شماره تماس (اختیاری)"
          type="tel"
          value={values.contactPhone}
          onChange={(event) => setValue('contactPhone', event.target.value)}
          error={fieldErrors.contactPhone}
          dir="ltr"
        />
      </div>
      <div className="form-grid">
        <FormField
          id="applyUrl"
          label="نشانی درخواست (اختیاری)"
          type="url"
          value={values.applyUrl}
          onChange={(event) => setValue('applyUrl', event.target.value)}
          error={fieldErrors.applyUrl}
          dir="ltr"
        />
      </div>
      <div className="form-grid">
        <FormField
          id="salaryMin"
          label="حداقل حقوق (اختیاری)"
          type="text"
          inputMode="numeric"
          value={values.salaryMin}
          onChange={(event) => setValue('salaryMin', event.target.value)}
          error={fieldErrors.salaryMin}
          dir="ltr"
        />
        <FormField
          id="salaryMax"
          label="حداکثر حقوق (اختیاری)"
          type="text"
          inputMode="numeric"
          value={values.salaryMax}
          onChange={(event) => setValue('salaryMax', event.target.value)}
          error={fieldErrors.salaryMax}
          dir="ltr"
        />
      </div>
    </FormSection>
  )
}

interface PostAdClassifiedSectionProps extends SectionCommonProps {
  images: ListingFormImage[]
  imageUploading: boolean
  onImageFiles: (files: FileList) => void
  onRemoveImage: (index: number) => void
  onSetPrimaryImage: (index: number) => void
}

export function PostAdClassifiedSection({
  values,
  fieldErrors,
  setValue,
  images,
  imageUploading,
  onImageFiles,
  onRemoveImage,
  onSetPrimaryImage,
}: PostAdClassifiedSectionProps) {
  return (
    <FormSection title="جزئیات آگهی متفرقه" description="راه تماس، قیمت و تصاویر آگهی (تا ۶ تصویر).">
      <FormField
        id="contactName"
        label="نام تماس"
        value={values.contactName}
        onChange={(event) => setValue('contactName', event.target.value)}
        error={fieldErrors.contactName}
        required
        maxLength={120}
      />
      <div className="form-grid">
        <FormField
          id="contactEmail"
          label="ایمیل تماس"
          type="email"
          value={values.contactEmail}
          onChange={(event) => setValue('contactEmail', event.target.value)}
          error={fieldErrors.contactEmail}
          dir="ltr"
          required
        />
        <FormField
          id="contactPhone"
          label="شماره تماس (اختیاری)"
          type="tel"
          value={values.contactPhone}
          onChange={(event) => setValue('contactPhone', event.target.value)}
          error={fieldErrors.contactPhone}
          dir="ltr"
        />
      </div>
      <div className="form-grid">
        <SelectField
          id="priceType"
          label="نوع قیمت"
          value={values.priceType as ListingPriceType}
          onChange={(event) => {
            const nextType = event.target.value as ListingPriceType
            setValue('priceType', nextType)
            if (nextType === 'free' || nextType === 'negotiable') {
              setValue('priceAmount', '')
            }
          }}
          error={fieldErrors.priceType}
          required
        >
          <option value="fixed">قیمت ثابت</option>
          <option value="negotiable">قابل مذاکره</option>
          <option value="free">رایگان</option>
          <option value="per_month">ماهانه</option>
        </SelectField>
        <FormField
          id="priceAmount"
          label="مبلغ (کرون)"
          type="text"
          inputMode="numeric"
          disabled={values.priceType === 'free' || values.priceType === 'negotiable'}
          value={values.priceAmount}
          onChange={(event) => setValue('priceAmount', event.target.value)}
          error={fieldErrors.priceAmount}
          dir="ltr"
        />
      </div>
      <MultiImageUploader
        id="classifiedImage"
        images={images}
        uploading={imageUploading}
        error={fieldErrors.imageUrl}
        onFilesSelected={onImageFiles}
        onRemove={onRemoveImage}
        onSetPrimary={onSetPrimaryImage}
      />
    </FormSection>
  )
}
