import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import FormAlert from '@/components/FormAlert/FormAlert'
import FormField from '@/components/FormField/FormField'
import FormSection from '@/components/FormSection/FormSection'
import { ROUTES } from '@/config/routes'
import { submitAdRequest } from '@/services/adRequestsService'
import { ApiError } from '@/services/apiClient'
import {
  buildAdRequestPayload,
  validateAdRequestForm,
  type AdRequestFormValues,
} from '@/lib/adRequestForm'
import type { AdPackageItem, AdRequestReceipt, FieldErrors } from '@/types'
import './AdRequestForm.css'

const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

const EMPTY_VALUES: AdRequestFormValues = {
  companyName: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  message: '',
}

interface AdRequestFormProps {
  selectedPackage?: AdPackageItem | null
  onClearPackage?: () => void
}

/**
 * فرم تماس درخواست تبلیغ. کاربر می‌تواند از کارت‌های بالا یک جایگاه پیشنهادی
 * انتخاب کند یا مستقیم پیام بفرستد؛ جزئیات نهایی بعد از تماس هماهنگ می‌شود.
 */
export default function AdRequestForm({
  selectedPackage = null,
  onClearPackage,
}: AdRequestFormProps = {}) {
  const [values, setValues] = useState<AdRequestFormValues>(EMPTY_VALUES)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<AdRequestReceipt | null>(null)

  const setValue = <K extends keyof AdRequestFormValues>(key: K, value: AdRequestFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    // به محض پر کردن تلفن یا ایمیل، خطای «حداقل یکی لازم است» از روی هر دو پاک می‌شود.
    if (key === 'contactPhone' || key === 'contactEmail') {
      setFieldErrors((current) => {
        const next = { ...current }
        delete next.contactPhone
        delete next.contactEmail
        return next
      })
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})

    const errors = validateAdRequestForm(values)
    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      return
    }

    setSubmitting(true)
    try {
      const payload = buildAdRequestPayload(values)
      if (selectedPackage) {
        const prefix = `جایگاه درخواستی: ${selectedPackage.label} (${selectedPackage.code})`
        payload.message = payload.message ? `${prefix}\n${payload.message}` : prefix
      }
      setReceipt(await submitAdRequest(payload))
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields ?? {})
        setFormError(error.status === 429 ? RATE_LIMIT_MESSAGE : error.message)
      } else {
        setFormError('ثبت درخواست ممکن نشد؛ کمی بعد دوباره تلاش کنید.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (receipt) {
    return (
      <div className="advertise__success" role="status">
        <span className="advertise__success-icon" aria-hidden="true">
          <CheckCircle2 size={40} />
        </span>
        <span className="advertise__success-badge">ثبت شد</span>
        <h2 className="advertise__success-title">درخواست تبلیغ شما ثبت شد</h2>
        <p className="advertise__success-text">{receipt.message}</p>

        {receipt.duplicate && (
          <FormAlert tone="info">
            این درخواست شبیه درخواست قبلی شماست و برای بازبینی علامت‌گذاری شد.
          </FormAlert>
        )}

        <dl className="advertise__receipt">
          <div>
            <dt>کد پیگیری</dt>
            <dd>#{receipt.id}</dd>
          </div>
        </dl>

        <p className="advertise__success-hint">
          کد پیگیری زیر مخصوص همین درخواست است؛ آن را نگه دارید. تیم تبلیغات بعد از
          تماس، جایگاه و جزئیات نمایش را با شما هماهنگ می‌کند.
        </p>
        <p className="advertise__success-token" dir="ltr">
          {receipt.statusToken}
        </p>
        <div className="advertise__success-actions">
          <Link className="btn btn--primary" to={ROUTES.advertiseStatus(receipt.statusToken)}>
            پیگیری وضعیت درخواست
          </Link>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setReceipt(null)
              setFormError(null)
              setFieldErrors({})
              setValues(EMPTY_VALUES)
            }}
          >
            ثبت درخواست دیگر
          </button>
        </div>
      </div>
    )
  }

  return (
    <form className="advertise__form" onSubmit={handleSubmit} noValidate>
      <FormSection
        title="اطلاعات تماس"
        description="فرم را پر کنید؛ بعد از تماس، جایگاه و نحوهٔ نمایش تبلیغ را با هم نهایی می‌کنیم."
      >
        {selectedPackage && (
          <div className="advertise__selected-package" role="status">
            <span>
              جایگاه انتخاب‌شده: <strong>{selectedPackage.label}</strong> (
              {selectedPackage.weeklyPriceSek !== null
                ? `${selectedPackage.weeklyPriceSek.toLocaleString('fa-IR')} کرون/هفته`
                : 'قیمت توافقی'}
              )
            </span>
            {onClearPackage && (
              <button type="button" className="btn btn--ghost" onClick={onClearPackage}>
                تغییر
              </button>
            )}
          </div>
        )}
        <div className="form-grid">
          <FormField
            id="ad-request-contact-name"
            label="نام"
            value={values.contactName}
            onChange={(event) => setValue('contactName', event.target.value)}
            required
            maxLength={120}
            error={fieldErrors.contactName}
          />
          <FormField
            id="ad-request-company"
            label="نام شرکت"
            value={values.companyName}
            onChange={(event) => setValue('companyName', event.target.value)}
            required
            maxLength={120}
            error={fieldErrors.advertiserName}
          />
        </div>

        <div className="form-grid">
          <FormField
            id="ad-request-phone"
            label="تلفن"
            type="tel"
            dir="ltr"
            autoComplete="tel"
            value={values.contactPhone}
            onChange={(event) => setValue('contactPhone', event.target.value)}
            required={!values.contactEmail.trim()}
            maxLength={32}
            error={fieldErrors.contactPhone}
            hint="حداقل یکی از تلفن یا ایمیل الزامی است."
          />
          <FormField
            id="ad-request-email"
            label="ایمیل"
            type="email"
            dir="ltr"
            autoComplete="email"
            value={values.contactEmail}
            onChange={(event) => setValue('contactEmail', event.target.value)}
            required={!values.contactPhone.trim()}
            maxLength={254}
            error={fieldErrors.contactEmail}
            hint="حداقل یکی از تلفن یا ایمیل الزامی است."
          />
        </div>

        <div className={`form-field${fieldErrors.message ? ' form-field--invalid' : ''}`}>
          <label className="form-field__label" htmlFor="ad-request-message">
            پیام (اختیاری)
          </label>
          <textarea
            id="ad-request-message"
            className="form-field__input"
            value={values.message}
            onChange={(event) => setValue('message', event.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="دربارهٔ کسب‌وکار یا زمان مناسب تماس بنویسید"
          />
          {fieldErrors.message && <p className="form-field__error">{fieldErrors.message}</p>}
        </div>
      </FormSection>

      <FormAlert>{formError}</FormAlert>

      <button type="submit" className="btn btn--primary btn--block advertise__submit" disabled={submitting}>
        {submitting ? 'در حال ارسال…' : 'ارسال درخواست'}
      </button>
    </form>
  )
}
