import './PostAdPage.css'
import { useContext, useState, useEffect, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { QueryClientContext } from '@tanstack/react-query'
import ArticleHeader from '@/components/ArticleHeader/ArticleHeader'
import { ClassifiedsNavIcon, JobsNavIcon } from '@/components/BottomNav/NavIcons'
import DetailLayout from '@/components/DetailLayout/DetailLayout'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import FormSection from '@/components/FormSection/FormSection'
import { MAX_LISTING_IMAGES } from '@/components/MultiImageUploader/MultiImageUploader'
import PageLoader from '@/components/PageLoader/PageLoader'
import StepsCard from '@/components/StepsCard/StepsCard'
import { ROUTES } from '@/config/routes'
import { useAuth } from '@/hooks/useAuth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useTaxonomy } from '@/hooks/useTaxonomy'
import {
  emptyListingForm,
  validateListingForm,
  buildListingPayload,
  type ClassifiedAdPayload,
  type ListingFormImage,
  type ListingFormValues,
  type ListingKind,
} from '@/lib/listingForm'
import { createJobAd, createClassifiedAd, uploadClassifiedImage } from '@/services/listingsService'
import type { ListingReceipt } from '@/types'
import PostAdReceipt from './PostAdReceipt'
import {
  PostAdClassifiedSection,
  PostAdJobSection,
  SelectField,
  TextAreaField,
} from './PostAdSections'

const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

export default function PostAdPage() {
  useDocumentTitle('ثبت آگهی')
  usePageHead({
    title: 'ثبت آگهی',
    description: 'ثبت آگهی کاری یا متفرقه در Hamvatan.se',
    path: null,
    noindex: true,
    type: 'website',
  })

  const navigate = useNavigate()
  const queryClient = useContext(QueryClientContext)
  const { user, isLoading: authLoading } = useAuth()

  const [kind, setKind] = useState<ListingKind>('job')
  const [values, setValues] = useState<ListingFormValues>(() => {
    const base = emptyListingForm('job')
    return { ...base, contactEmail: user?.email ?? base.contactEmail }
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<ListingReceipt | null>(null)

  const [images, setImages] = useState<ListingFormImage[]>([])
  const [imageUploading, setImageUploading] = useState(false)

  const formResetKey = `${kind}:${user?.email ?? ''}:${user?.displayName ?? ''}`
  const [lastResetKey, setLastResetKey] = useState(formResetKey)
  if (formResetKey !== lastResetKey) {
    const base = emptyListingForm(kind)
    setLastResetKey(formResetKey)
    setValues({
      ...base,
      contactEmail: user?.email ?? base.contactEmail,
      contactName:
        kind === 'classified' ? (user?.displayName ?? base.contactName) : base.contactName,
    })
    setFieldErrors({})
    setFormError(null)
    setReceipt(null)
    setImages([])
  }

  const { categories: jobCategories, locations: cities } = useTaxonomy('jobs')
  const { categories: classifiedCategories } = useTaxonomy('classifieds')

  useEffect(() => {
    if (!authLoading && !user) {
      navigate(ROUTES.login, { replace: true, state: { from: ROUTES.postAd } })
    }
  }, [authLoading, user, navigate])

  const setValue = <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  const handleImageFiles = async (fileList: FileList) => {
    const remaining = Math.max(0, MAX_LISTING_IMAGES - images.length)
    const selected = Array.from(fileList).slice(0, remaining)
    if (!selected.length) return

    for (const file of selected) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setFieldErrors((prev) => ({ ...prev, imageUrl: 'فرمت تصویر باید JPEG، PNG یا WebP باشد.' }))
        return
      }
      if (file.size > 2 * 1024 * 1024) {
        setFieldErrors((prev) => ({ ...prev, imageUrl: 'حجم تصویر نباید بیشتر از ۲ مگابایت باشد.' }))
        return
      }
    }

    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.imageUrl
      return next
    })
    setImageUploading(true)
    try {
      const uploaded: ListingFormImage[] = []
      for (const file of selected) {
        const result = await uploadClassifiedImage(file)
        uploaded.push({
          url: result.url,
          width: result.width ?? null,
          height: result.height ?? null,
        })
      }
      setImages((current) => {
        const next = [...current, ...uploaded].slice(0, MAX_LISTING_IMAGES)
        const primary = next[0]
        setValue('imageUrl', primary?.url ?? '')
        setValue('imageWidth', primary?.width ? String(primary.width) : '')
        setValue('imageHeight', primary?.height ? String(primary.height) : '')
        return next
      })
    } catch {
      setFormError('آپلود تصویر انجام نشد؛ لطفاً دوباره تلاش کنید.')
    } finally {
      setImageUploading(false)
    }
  }

  const removeImage = (index: number) => {
    setImages((current) => {
      const next = current.filter((_, i) => i !== index)
      const primary = next[0]
      setValue('imageUrl', primary?.url ?? '')
      setValue('imageWidth', primary?.width ? String(primary.width) : '')
      setValue('imageHeight', primary?.height ? String(primary.height) : '')
      return next
    })
  }

  const setPrimaryImage = (index: number) => {
    setImages((current) => {
      if (index <= 0 || index >= current.length) return current
      const next = [current[index], ...current.filter((_, i) => i !== index)]
      const primary = next[0]
      setValue('imageUrl', primary.url)
      setValue('imageWidth', primary.width ? String(primary.width) : '')
      setValue('imageHeight', primary.height ? String(primary.height) : '')
      return next
    })
  }

  const uploadedImage = images[0] ?? null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const errors = validateListingForm(values, uploadedImage)
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    setFormError(null)

    const basePayload = buildListingPayload(values, uploadedImage)
    const payload =
      kind === 'classified' && images.length > 1
        ? ({ ...(basePayload as ClassifiedAdPayload), images } as ClassifiedAdPayload)
        : basePayload

    const promise =
      kind === 'job'
        ? createJobAd(payload as Parameters<typeof createJobAd>[0])
        : createClassifiedAd(payload as ClassifiedAdPayload)

    promise
      .then((data: ListingReceipt) => {
        setReceipt(data)
        setSubmitting(false)
        void queryClient?.invalidateQueries({ queryKey: ['my-listings'] })
      })
      .catch((error) => {
        setSubmitting(false)
        if (error.status === 401) {
          navigate(ROUTES.login, { replace: true, state: { from: ROUTES.postAd } })
          return
        }
        if (error.status === 429) {
          setFormError(RATE_LIMIT_MESSAGE)
          return
        }
        const errs = error.fields ?? {}
        setFieldErrors((prev) => ({ ...prev, ...errs }))
        setFormError(error.message || 'خطا در ثبت آگهی؛ لطفاً دوباره تلاش کنید.')
      })
  }

  if (authLoading) {
    return <PageLoader label="در حال بررسی حساب کاربری…" />
  }

  if (!user) {
    return null
  }

  if (receipt) {
    return (
      <PostAdReceipt
        receipt={receipt}
        onManageListings={() => navigate(`${ROUTES.account}?tab=listings`, { replace: true })}
        onReset={() => {
          const base = emptyListingForm(kind)
          setReceipt(null)
          setImages([])
          setValues({
            ...base,
            contactEmail: user.email ?? '',
            contactName: kind === 'classified' ? (user.displayName ?? '') : '',
          })
        }}
        onGoHome={() => navigate(ROUTES.home, { replace: true })}
      />
    )
  }

  return (
    <div className="container page postad-page">
      <ArticleHeader
        className="postad-page__header"
        title="ثبت آگهی"
        lead="نوع آگهی را انتخاب کنید و فرم را کامل کنید. آگهی پس از تأیید مدیریت منتشر می‌شود."
      />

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
              { title: 'ثبت فرم', text: 'آگهی به حساب کاربری شما متصل می‌شود.' },
              { title: 'بررسی', text: 'تیم هموطن آگهی را بررسی می‌کند.' },
              {
                title: 'مدیریت در پروفایل',
                text: 'هر زمان از بخش «آگهی‌های من» در پروفایل خود می‌توانید آگهی را ویرایش، تمدید یا حذف کنید.',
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
                {(kind === 'job' ? jobCategories : classifiedCategories).map((c) => (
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
            <PostAdJobSection values={values} fieldErrors={fieldErrors} setValue={setValue} />
          )}

          {kind === 'classified' && (
            <PostAdClassifiedSection
              values={values}
              fieldErrors={fieldErrors}
              setValue={setValue}
              images={images}
              imageUploading={imageUploading}
              onImageFiles={(files) => void handleImageFiles(files)}
              onRemoveImage={removeImage}
              onSetPrimaryImage={setPrimaryImage}
            />
          )}

          <p className="postad-legal-note">
            با ثبت آگهی،{' '}
            <Link to={ROUTES.terms} className="link">
              قوانین و مقررات استفاده
            </Link>
            {' و '}
            <Link to={ROUTES.privacy} className="link">
              سیاست حریم خصوصی
            </Link>
            {' را می‌پذیرید. محتوای نامناسب یا کلاهبرداری بلافاصله حذف می‌شود.'}
          </p>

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
