import './PostAdPage.css'
import { useState, useEffect, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, ImagePlus } from 'lucide-react'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import { ClassifiedsNavIcon, JobsNavIcon } from '@/components/BottomNav/NavIcons'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import FormSection from '@/components/FormSection/FormSection'
import StepsCard from '@/components/StepsCard/StepsCard'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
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

const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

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
  const errorId = error ? `${id}-error` : undefined
  const describedBy = errorId ?? `${id}-hint`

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
  const errorId = error ? `${id}-error` : undefined
  const describedBy = errorId ?? `${id}-hint`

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
  useDocumentTitle('ثبت آگهی')
  usePageHead({
    title: 'ثبت آگهی',
    description: 'ثبت آگهی کاری یا متفرقه در Hamvatan.se',
    noindex: true,
    type: 'website',
  })

  const navigate = useNavigate()

  const [kind, setKind] = useState<ListingKind>('job')
  const [values, setValues] = useState<ListingFormValues>(() => emptyListingForm(kind))
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<ListingReceipt | null>(null)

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

  const uploadedImage = values.imageUrl
    ? {
        url: values.imageUrl,
        width: values.imageWidth ? Number(values.imageWidth) : null,
        height: values.imageHeight ? Number(values.imageHeight) : null,
      }
    : null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const errors = validateListingForm(values, uploadedImage)
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    setFormError(null)

    const payload = buildListingPayload(values, uploadedImage)

    const promise =
      kind === 'job'
        ? createJobAd(payload as Parameters<typeof createJobAd>[0])
        : createClassifiedAd(payload as Parameters<typeof createClassifiedAd>[0])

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
        setFormError(error.message || 'خطا در ثبت آگهی؛ لطفاً دوباره تلاش کنید.')
      })
  }

  if (receipt) {
    return (
      <div className="postad-receipt">
        <div className="postad-receipt__card">
          <div className="postad-receipt__icon" aria-hidden="true">
            <CheckCircle2 size={40} />
          </div>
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
    <div className="container page postad-page">
      <ArticleHeader
        className="postad-page__header"
        title="ثبت آگهی"
        lead="نوع آگهی را انتخاب کنید و فرم را کامل کنید. آگهی پس از تأیید مدیریت منتشر می‌شود."
      />

      {/* انتخاب نوع آگهی: دو گزینهٔ رنگی هم‌سبک کارت‌های صفحهٔ اصلی */}
      <div className="postad-kind" role="group" aria-label="نوع آگهی">
        <button
          type="button"
          className={`postad-kind__option postad-kind__option--job${kind === 'job' ? ' is-active' : ''}`}
          aria-pressed={kind === 'job'}
          onClick={() => setKind('job')}
        >
          <span className="postad-kind__icon" aria-hidden="true">
            <JobsNavIcon size={28} />
          </span>
          <span className="postad-kind__text">
            <span className="postad-kind__label">آگهی کاری</span>
            <span className="postad-kind__hint">استخدام و فرصت شغلی</span>
          </span>
        </button>
        <button
          type="button"
          className={`postad-kind__option postad-kind__option--classified${kind === 'classified' ? ' is-active' : ''}`}
          aria-pressed={kind === 'classified'}
          onClick={() => setKind('classified')}
        >
          <span className="postad-kind__icon" aria-hidden="true">
            <ClassifiedsNavIcon size={28} />
          </span>
          <span className="postad-kind__text">
            <span className="postad-kind__label">آگهی متفرقه</span>
            <span className="postad-kind__hint">خرید و فروش، مسکن و خدمات</span>
          </span>
        </button>
      </div>

      <DetailLayout
        className="postad-page__layout"
        aside={
          <StepsCard
            title="بعد از ثبت چه می‌شود؟"
            steps={[
              { title: 'ثبت فرم', text: 'کد پیگیری و لینک مدیریت آگهی را می‌گیرید.' },
              { title: 'بررسی', text: 'تیم هموطن آگهی را بررسی می‌کند.' },
              {
                title: 'انتشار',
                text: 'آگهی منتشر می‌شود و با همان لینک ویرایش، تمدید یا بسته می‌شود.',
              },
            ]}
          />
        }
      >
        <form className="postad-form" onSubmit={handleSubmit} noValidate>
          {formError && <FormAlert>{formError}</FormAlert>}

          <FormSection
            title="مشخصات اصلی"
            description="عنوان روشن و توضیح کامل، آگهی را زودتر به نتیجه می‌رساند."
          >
            <FormField
              id="title"
              label="عنوان آگهی"
              value={values.title}
              onChange={(event) => setValue('title', event.target.value)}
              error={fieldErrors.title}
              autoComplete="off"
              required
              maxLength={120}
            />
            <TextAreaField
              id="description"
              label="توضیحات آگهی"
              value={values.description}
              onChange={(event) => setValue('description', event.target.value)}
              error={fieldErrors.description}
              required
              rows={4}
            />
            <div className="form-grid">
              <SelectField
                id="categorySlug"
                label="دسته‌بندی"
                value={values.categorySlug}
                onChange={(event) => setValue('categorySlug', event.target.value)}
                error={fieldErrors.categorySlug}
                required
              >
                <option value="">انتخاب دسته‌بندی</option>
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
                label="شهر"
                value={values.citySlug}
                onChange={(event) => setValue('citySlug', event.target.value)}
              >
                <option value="">انتخاب شهر (اختیاری)</option>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </SelectField>
            </div>
          </FormSection>

          {kind === 'job' && (
            <FormSection
              title="جزئیات آگهی کاری"
              description="کارفرما، نوع همکاری و راه درخواست."
            >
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
          )}

          {kind === 'classified' && (
            <FormSection
              title="جزئیات آگهی متفرقه"
              description="راه تماس، قیمت و یک تصویر."
            >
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
              <div className="form-field">
                <label className="form-field__label" htmlFor="classifiedImage">
                  تصویر آگهی (اختیاری)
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
                  </div>
                ) : (
                  <label className="postad-upload" htmlFor="classifiedImage">
                    <ImagePlus size={26} aria-hidden="true" />
                    <span className="postad-upload__title">انتخاب تصویر</span>
                    <span className="postad-upload__hint">JPG، PNG یا WebP</span>
                  </label>
                )}
                {!imagePreview && (
                  <input
                    className="postad-upload__input"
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
            </FormSection>
          )}

          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={submitting || imageUploading}
          >
            {submitting && <span className="btn__spinner" aria-hidden="true" />}
            {submitting ? 'در حال ثبت…' : 'ثبت آگهی'}
          </button>
        </form>
      </DetailLayout>
    </div>
  )
}
