import { useCallback, useContext, useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { QueryClientContext } from '@tanstack/react-query'
import ListingRequestReceipt from '@/components/ListingRequestReceipt/ListingRequestReceipt'
import { ROUTES } from '@/config/routes'
import { useAuth } from '@/hooks/useAuth'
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
import JobAdRequestFields from './JobAdRequestFields'
import './JobAdRequestForm.css'

const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

/**
 * دکمهٔ «درخواست ثبت آگهی» در صفحه /jobs. فرم در یک دیالوگ باز می‌شود، اطلاعات
 * لازم را می‌گیرد و ردیف را با وضعیت «در انتظار بررسی» در job_ads ذخیره می‌کند.
 */
export default function JobAdRequestForm() {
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

      {open && <JobAdRequestDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function JobAdRequestDialog({ onClose }: { onClose: () => void }) {
  const { data: taxonomy } = useJobCategories()
  const queryClient = useContext(QueryClientContext)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const categories = taxonomy.categories
  const locations = taxonomy.locations

  const [values, setValues] = useState<ListingFormValues>(() => ({
    ...emptyListingForm('job'),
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
      const receiptResult = await createJobAd(buildListingPayload(values, null) as JobAdPayload)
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
          <ListingRequestReceipt
            kind="job"
            prefix="job-request"
            receipt={receipt}
            onReset={resetForm}
            onClose={onClose}
          />
        ) : (
          <JobAdRequestFields
            values={values}
            fieldErrors={fieldErrors}
            formError={formError}
            categories={categories}
            locations={locations}
            submitting={submitting}
            onSetValue={setValue}
            onClose={handleClose}
            onSubmit={handleSubmit}
          />
        )}
      </div>
    </div>
  )
}
