import { useCallback, useContext, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { QueryClientContext } from '@tanstack/react-query'
import ListingRequestReceipt from '@/components/ListingRequestReceipt/ListingRequestReceipt'
import { ROUTES } from '@/config/routes'
import { useAuth } from '@/hooks/useAuth'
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
import ClassifiedAdRequestFields from './ClassifiedAdRequestFields'
import './ClassifiedAdRequestForm.css'

const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

function needsPriceAmount(priceType: ListingPriceType): boolean {
  return priceType === 'fixed' || priceType === 'per_month'
}

/**
 * دکمهٔ «درخواست ثبت آگهی» در صفحه /classifieds. فرم در یک دیالوگ باز می‌شود،
 * اطلاعات لازم را می‌گیرد و ردیف را با وضعیت «در انتظار بررسی» در classified_ads
 * ذخیره می‌کند.
 */
export default function ClassifiedAdRequestForm() {
  const [open, setOpen] = useState(false)
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const handleOpen = () => {
    if (isLoading) return
    if (!user) {
      navigate(ROUTES.login, { state: { from: pathname } })
      return
    }
    setOpen(true)
  }

  return (
    <>
      <button type="button" className="btn btn--primary" onClick={handleOpen}>
        درخواست ثبت آگهی
      </button>

      {open && <ClassifiedAdRequestDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function ClassifiedAdRequestDialog({ onClose }: { onClose: () => void }) {
  const { data: taxonomy } = useClassifiedCategories()
  const queryClient = useContext(QueryClientContext)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const categories = taxonomy.categories
  const locations = taxonomy.locations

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
    setFormError(null)
    try {
      const result = await uploadClassifiedImage(file)
      setImagePreview(result.url)
      setValue('imageUrl', result.url)
      if (result.width) setValue('imageWidth', String(result.width))
      if (result.height) setValue('imageHeight', String(result.height))
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.message
          ? error.message
          : 'آپلود تصویر انجام نشد؛ لطفاً دوباره تلاش کنید.',
      )
    } finally {
      setImageUploading(false)
    }
  }

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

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
    if (submitting || imageUploading) return
    onClose()
  }, [submitting, imageUploading, onClose])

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

  const selectPriceType = (priceType: ListingPriceType) => {
    setValues((current) => ({
      ...current,
      priceType,
      priceAmount: needsPriceAmount(priceType) ? current.priceAmount : '',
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
    if (imageUploading) return
    setFormError(null)

    const errors = validateListingForm(values, uploadedImage)
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      const receiptResult = await createClassifiedAd(
        buildListingPayload(values, uploadedImage) as ClassifiedAdPayload,
      )
      setReceipt(receiptResult)
      void queryClient?.invalidateQueries({ queryKey: ['my-listings'] })
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          onClose()
          navigate(ROUTES.login, { state: { from: pathname } })
          return
        }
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
            disabled={submitting || imageUploading}
          >
            ×
          </button>
        </header>

        {receipt ? (
          <ListingRequestReceipt
            kind="classified"
            prefix="classified-request"
            receipt={receipt}
            onReset={resetForm}
            onClose={onClose}
          />
        ) : (
          <ClassifiedAdRequestFields
            values={values}
            fieldErrors={fieldErrors}
            formError={formError}
            categories={categories}
            locations={locations}
            priceDisabled={!needsPriceAmount(values.priceType)}
            imagePreview={imagePreview}
            imageUploading={imageUploading}
            submitting={submitting}
            onSetValue={setValue}
            onSelectPriceType={selectPriceType}
            onImageChange={handleImageChange}
            onRemoveImage={removeImage}
            onClose={handleClose}
            onSubmit={handleSubmit}
          />
        )}
      </div>
    </div>
  )
}
