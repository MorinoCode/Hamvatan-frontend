import './PostAdPage.css'
import { useState, useEffect, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ROUTES } from '@/config/routes'
import { JOB_TYPES } from '@/constants/categories'
import { useTaxonomy } from '@/hooks/useTaxonomy'
import {
  emptyListingForm,
  validateListingForm,
  buildListingPayload,
  type ListingFormValues,
  type ListingKind,
  type ListingEmploymentType,
  type ListingPriceType,
} from '@/lib/listingForm'
import { createJobAd, createClassifiedAd, uploadClassifiedImage } from '@/services/listingsService'
import type { ListingReceipt } from '@/types'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import PasswordField from '@/components/PasswordField/PasswordField'

const RATE_LIMIT_MESSAGE =
  'Too many requests; please try again in a few minutes.'

function TextAreaField({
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
  onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void
  error?: string
  required?: boolean
  rows?: number
}) {
  const hintId = error ? undefined : `${id}-hint`
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`form-field ${error ? 'form-field--invalid' : ''}`}>
      <label className="form-field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="form-field__required" aria-hidden="true">*</span>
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
        <p className="form-field__error" id={errorId}>{error}</p>
      )}
    </div>
  )
}

function SelectField({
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
  onChange: (event: React.ChangeEvent<HTMLSelectElement>) => void
  error?: string
  required?: boolean
  children: React.ReactNode
}) {
  const hintId = error ? undefined : `${id}-hint`
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`form-field ${error ? 'form-field--invalid' : ''}`}>
      <label className="form-field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="form-field__required" aria-hidden="true">*</span>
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
        <p className="form-field__error" id={errorId}>{error}</p>
      )}
    </div>
  )
}

export default function PostAdPage() {
  useDocumentTitle('Post Ad')

  const navigate = useNavigate()

  const [kind, setKind] = useState<ListingKind>('job')
  const [values, setValues] = useState<ListingFormValues>(() => emptyListingForm(kind))
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<ListingReceipt | null>(null)

  const [contactPassword, setContactPassword] = useState('')
  const [showAuthFields, setShowAuthFields] = useState(false)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageUploading, setImageUploading] = useState(false)

  // Taxonomy data from API with static fallback for first paint
  const { categories: jobCategories } = useTaxonomy('jobs')
  const { categories: classifiedCategories } = useTaxonomy('classifieds')
  const { locations: cities } = useTaxonomy('jobs') // cities are same for both

  useEffect(() => {
    setValues(emptyListingForm(kind))
    setFieldErrors({})
    setFormError(null)
    setReceipt(null)
    setImagePreview(null)
  }, [kind])

  const setValue = <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  const handleImageUpload = async (file: File) => {
    setImageUploading(true)
    try {
      const result = await uploadClassifiedImage(file)
      setImagePreview(result.url)
      setValue('imageUrl', result.url)
      if (result.width) setValue('imageWidth', String(result.width))
      if (result.height) setValue('imageHeight', String(result.height))
    } catch (error) {
      setFormError('Image upload failed; please try again.')
    } finally {
      setImageUploading(false)
    }
  }

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Client-side validation
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFieldErrors((prev) => ({ ...prev, imageUrl: 'Image format must be JPEG, PNG, or WebP' }))
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setFieldErrors((prev) => ({ ...prev, imageUrl: 'Image size must not exceed 2 MB' }))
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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const errors = validateListingForm(values, null)
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    setFormError(null)

    const payload = buildListingPayload(values, null)

    const promise =
      kind === 'job'
        ? createJobAd(payload as any)
        : createClassifiedAd(payload as any)

    promise
      .then((data: ListingReceipt) => {
        setReceipt(data)
        setSubmitting(false)
      })
      .catch((error) => {
        setSubmitting(false)
        if (error.status === 429) {
          setFormError(RATE_LIMIT_MESSAGE)
          return
        }
        const fieldErrors = error.fields ?? {}
        setFieldErrors((prev) => ({ ...prev, ...fieldErrors }))
        setFormError(error.message || 'Error submitting ad')
      })
  }

  if (receipt) {
    return (
      <div className="postad-receipt">
        <div className="postad-receipt__card">
          <div className="postad-receipt__icon">OK</div>
          <h2>آگهی شما ثبت شد</h2>
          <p className="postad-receipt__status">
            وضعیت: {receipt.status === 'pending_review' ? 'در انتظار بررسی' : receipt.status}
          </p>
          <div className="postad-receipt__token">
            <strong>کد پیگیری:</strong>
            <code>{receipt.statusToken}</code>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => navigator.clipboard.writeText(receipt.statusToken)}
            >
              کپی
            </button>
          </div>
          <p className="postad-receipt__note">
            این کد را برای مدیریت آگهی خود ذخیره کنید.
          </p>
          <p className="postad-receipt__warning">
            {receipt.warning ?? (
              <>
                <strong>مهم:</strong> این لینک حاوی کد پیگیری است که امکان مدیریت آگهی را می‌دهد.
                لطفاً این لینک را محرمانه نگه دارید و با کسی به اشتراک نگذارید.
                در صورت افشا، هر کسی می‌تواند آگهی را ویرایش، تمدید یا ببندد.
              </>
            )}
          </p>
          <div className="postad-receipt__actions">
            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={() => navigate(ROUTES.listingStatus(kind, receipt.statusToken), { replace: true })}
            >
              پیگیری آگهی
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => navigate(ROUTES.home, { replace: true })}
            >
              بازگشت به صفحه اصلی
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="postad-page">
      <div className="postad-card">
        <div className="postad-card__header">
          <span className="postad-card__logo" aria-hidden="true">
            T
          </span>
          <div>
            <strong>Hamvatan.se</strong>
            <span>New Ad</span>
          </div>
        </div>

        <div className="postad-card__intro">
          <h1>Post Ad</h1>
          <p>Choose ad type and fill out the form. After submission, the ad awaits admin approval.</p>
        </div>

        <div className="postad-card__tabs">
          <button
            type="button"
            className={`tab ${kind === 'job' ? 'tab--active' : ''}`}
            onClick={() => setKind('job')}
          >
            Job Ad
          </button>
          <button
            type="button"
            className={`tab ${kind === 'classified' ? 'tab--active' : ''}`}
            onClick={() => setKind('classified')}
          >
            Classified Ad
          </button>
        </div>

        <form className="postad-card__form" onSubmit={handleSubmit} noValidate>
          {formError && <FormAlert>{formError}</FormAlert>}

          <div className="form-section">
            <h3 className="form-section__title">Common Fields</h3>
            <FormField
              id="title"
              label="Title"
              value={values.title}
              onChange={(event) => setValue('title', event.target.value)}
              error={fieldErrors.title}
              autoComplete="off"
              required
              maxLength={120}
            />
            <TextAreaField
              id="description"
              label="Description"
              value={values.description}
              onChange={(event) => setValue('description', event.target.value)}
              error={fieldErrors.description}
              required
              rows={4}
            />
            <SelectField
              id="categorySlug"
              label="Category"
              value={values.categorySlug}
              onChange={(event) => setValue('categorySlug', event.target.value)}
              error={fieldErrors.categorySlug}
              required
            >
              <option value="">Select category</option>
              {kind === 'job'
                ? jobCategories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))
                : classifiedCategories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
            </SelectField>
            <SelectField
              id="citySlug"
              label="City"
              value={values.citySlug}
              onChange={(event) => setValue('citySlug', event.target.value)}
            >
              <option value="">Select city (optional)</option>
              {cities.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </SelectField>
          </div>

          {kind === 'job' && (
            <div className="form-section">
              <h3 className="form-section__title">Job Ad Details</h3>
              <FormField
                id="companyName"
                label="Employer name"
                value={values.companyName}
                onChange={(event) => setValue('companyName', event.target.value)}
                error={fieldErrors.companyName}
                required
                maxLength={120}
              />
              <SelectField
                id="employmentType"
                label="Employment type"
                value={values.employmentType as ListingEmploymentType}
                onChange={(event) => setValue('employmentType', event.target.value as ListingEmploymentType)}
                error={fieldErrors.employmentType}
                required
              >
                {JOB_TYPES.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.label}
                  </option>
                ))}
              </SelectField>
              <FormField
                id="contactEmail"
                label="Contact email"
                type="email"
                value={values.contactEmail}
                onChange={(event) => setValue('contactEmail', event.target.value)}
                error={fieldErrors.contactEmail}
                dir="ltr"
                required
              />
              <FormField
                id="applyUrl"
                label="Apply URL"
                type="url"
                value={values.applyUrl}
                onChange={(event) => setValue('applyUrl', event.target.value)}
                error={fieldErrors.applyUrl}
                dir="ltr"
              />
              <div className="salary-row">
                <FormField
                  id="salaryMin"
                  label="Min salary"
                  type="text"
                  inputMode="numeric"
                  value={values.salaryMin}
                  onChange={(event) => setValue('salaryMin', event.target.value)}
                  error={fieldErrors.salaryMin}
                  dir="ltr"
                />
                <FormField
                  id="salaryMax"
                  label="Max salary"
                  type="text"
                  inputMode="numeric"
                  value={values.salaryMax}
                  onChange={(event) => setValue('salaryMax', event.target.value)}
                  error={fieldErrors.salaryMax}
                  dir="ltr"
                />
              </div>
            </div>
          )}

          {kind === 'classified' && (
            <div className="form-section">
              <h3 className="form-section__title">Classified Ad Details</h3>
              <FormField
                id="contactName"
                label="Contact name"
                value={values.contactName}
                onChange={(event) => setValue('contactName', event.target.value)}
                error={fieldErrors.contactName}
                required
                maxLength={120}
              />
              <FormField
                id="contactEmail"
                label="Contact email"
                type="email"
                value={values.contactEmail}
                onChange={(event) => setValue('contactEmail', event.target.value)}
                error={fieldErrors.contactEmail}
                dir="ltr"
                required
              />
              <FormField
                id="contactPhone"
                label="Contact phone"
                type="tel"
                value={values.contactPhone}
                onChange={(event) => setValue('contactPhone', event.target.value)}
                error={fieldErrors.contactPhone}
                dir="ltr"
              />
              <div className="price-row">
                <SelectField
                  id="priceType"
                  label="Price type"
                  value={values.priceType as ListingPriceType}
                  onChange={(event) => setValue('priceType', event.target.value as ListingPriceType)}
                  required
                >
                  <option value="fixed">Fixed price</option>
                  <option value="negotiable">Negotiable</option>
                  <option value="free">Free</option>
                  <option value="per_month">Per month</option>
                </SelectField>
                <FormField
                  id="priceAmount"
                  label="Amount"
                  type="text"
                  inputMode="numeric"
                  value={values.priceAmount}
                  onChange={(event) => setValue('priceAmount', event.target.value)}
                  error={fieldErrors.priceAmount}
                  dir="ltr"
                />
              </div>
              <div className="form-field">
                <label className="form-field__label" htmlFor="classifiedImage">
                  Ad image
                  <span className="form-field__required" aria-hidden="true">*</span>
                </label>
                {imagePreview ? (
                  <div className="image-preview">
                    <img src={imagePreview} alt="Ad image preview" width="200" height="150" loading="lazy" decoding="async" />
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      onClick={removeImage}
                    >
                      Remove image
                    </button>
                    {imageUploading && <span className="uploading">Uploading...</span>}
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
            </div>
          )}

          <div className="form-section">
            <h3 className="form-section__title">Verification</h3>
            <div className="auth-toggle">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={showAuthFields}
                  onChange={(event) => setShowAuthFields(event.target.checked)}
                />
                {'Register with account'}
              </label>
            </div>
            {showAuthFields && (
              <>
                <PasswordField
                  id="contactPassword"
                  label="Password"
                  value={contactPassword}
                  onChange={(event) => setContactPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                />
              </>
            )}
          </div>

          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={submitting}
          >
            {submitting && <span className="btn__spinner" aria-hidden="true" />}
            {submitting ? 'Submitting...' : 'Post ad'}
          </button>
        </form>

        <div className="postad-card__footer">
          <p className="postad-card__note">
            {'After posting, you receive a tracking code to edit, renew or close the ad.'}
          </p>
        </div>
      </div>
    </div>
  )
}