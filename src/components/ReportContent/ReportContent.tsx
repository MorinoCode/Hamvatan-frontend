import { useId, useState, type FormEvent } from 'react'
import FormAlert from '@/components/FormAlert/FormAlert'
import { ApiError } from '@/services/apiClient'
import {
  submitContentReport,
  type ContentReportReason,
  type ContentReportTargetType,
} from '@/services/reportsService'
import type { FieldErrors } from '@/types'
import './ReportContent.css'

const REASONS: Array<{ value: ContentReportReason; label: string }> = [
  { value: 'scam', label: 'کلاهبرداری یا تقلب' },
  { value: 'spam', label: 'تبلیغات مزاحم یا تکراری' },
  { value: 'copyright', label: 'نقض حق نشر' },
  { value: 'inappropriate', label: 'محتوای نامناسب' },
  { value: 'other', label: 'سایر' },
]

const TARGET_LABELS: Record<ContentReportTargetType, string> = {
  classified: 'آگهی',
  job: 'آگهی کاری',
  news: 'خبر',
  business: 'کسب‌وکار',
}

const RATE_LIMIT_MESSAGE =
  'تعداد گزارش‌های شما زیاد بوده است؛ چند دقیقه بعد دوباره تلاش کنید.'

interface ReportContentProps {
  targetType: ContentReportTargetType
  targetId: string | number
  targetTitle: string
}

/**
 * فرم سادهٔ گزارش تخلف؛ لینکش ته هر صفحهٔ عمومی خبر/آگهی است.
 * پیش از ارسال، همان قواعد سرور (دلیل «سایر» نیاز به توضیح، قالب ایمیل) در
 * مرورگر هم بررسی می‌شوند و خطای فیلد کنار همان ورودی می‌آید.
 */
export default function ReportContent({ targetType, targetId, targetTitle }: ReportContentProps) {
  const prefix = useId()
  const [expanded, setExpanded] = useState(false)
  const [reason, setReason] = useState<ContentReportReason>('scam')
  const [details, setDetails] = useState('')
  const [email, setEmail] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const label = TARGET_LABELS[targetType]

  const reset = () => {
    setReason('scam')
    setDetails('')
    setEmail('')
    setFieldErrors({})
    setFormError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})

    const errors: FieldErrors = {}
    const trimmedDetails = details.trim()
    const trimmedEmail = email.trim()

    if (reason === 'other' && !trimmedDetails) {
      errors.details = 'برای «سایر»، توضیح کوتاهی بنویسید'
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      errors.reporterEmail = 'ایمیل معتبر نیست'
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      return
    }

    setSubmitting(true)
    try {
      const receipt = await submitContentReport({
        targetType,
        targetId: String(targetId),
        reason,
        details: trimmedDetails || null,
        reporterEmail: trimmedEmail || null,
      })
      setSuccess(receipt.message)
      setExpanded(false)
      reset()
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(error.fields ?? {})
        setFormError(error.status === 429 ? RATE_LIMIT_MESSAGE : error.message)
      } else {
        setFormError('ثبت گزارش ممکن نشد؛ کمی بعد دوباره تلاش کنید.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <section className="report-content report-content--open" aria-label="گزارش تخلف">
        <p className="report-content__success" role="status">
          {success}
        </p>
      </section>
    )
  }

  return (
    <section
      className={`report-content${expanded ? ' report-content--open' : ''}`}
      aria-label="گزارش تخلف"
    >
      {!expanded ? (
        // دکمهٔ هم‌قد بقیهٔ دکمه‌های صفحه (btn)؛ در صفحهٔ آگهی کاری کنار
        // «ارسال درخواست» می‌نشیند و فرم باز شده زیر همان ردیف باز می‌شود.
        <button
          type="button"
          className="btn btn--ghost report-content__toggle"
          aria-expanded={false}
          onClick={() => {
            setExpanded(true)
            setFormError(null)
            setFieldErrors({})
          }}
        >
          گزارش این محتوا
        </button>
      ) : (
        <form className="report-content__form" onSubmit={handleSubmit} noValidate>
          <div className="report-content__head">
            <h2 className="report-content__title">گزارش تخلف</h2>
            <button
              type="button"
              className="report-content__close"
              onClick={() => {
                setExpanded(false)
                reset()
              }}
            >
              بستن
            </button>
          </div>

          <p className="report-content__hint">
            اگر این {label} («{targetTitle}») مشکل قانونی یا ایمنی دارد، به ما بگویید. گزارش
            بدون حساب کاربری ثبت می‌شود و در صف بررسی قرار می‌گیرد.
          </p>

          <div className="report-content__field">
            <label htmlFor={`${prefix}-reason`}>دلیل گزارش</label>
            <select
              id={`${prefix}-reason`}
              value={reason}
              onChange={(event) => setReason(event.target.value as ContentReportReason)}
            >
              {REASONS.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>

          <div className="report-content__field">
            <label htmlFor={`${prefix}-details`}>
              توضیح {reason === 'other' ? '' : '(اختیاری)'}
            </label>
            <textarea
              id={`${prefix}-details`}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="چه چیزی مشکل دارد؟ اگر مدرکی دارید، کوتاه توضیح دهید."
              aria-invalid={fieldErrors.details ? 'true' : undefined}
              aria-describedby={fieldErrors.details ? `${prefix}-details-error` : undefined}
            />
            {fieldErrors.details && (
              <p className="report-content__error" id={`${prefix}-details-error`}>
                {fieldErrors.details}
              </p>
            )}
          </div>

          <div className="report-content__field">
            <label htmlFor={`${prefix}-email`}>ایمیل برای پیگیری (اختیاری)</label>
            <input
              id={`${prefix}-email`}
              type="email"
              dir="ltr"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              aria-invalid={fieldErrors.reporterEmail ? 'true' : undefined}
              aria-describedby={fieldErrors.reporterEmail ? `${prefix}-email-error` : undefined}
            />
            {fieldErrors.reporterEmail && (
              <p className="report-content__error" id={`${prefix}-email-error`}>
                {fieldErrors.reporterEmail}
              </p>
            )}
          </div>

          <FormAlert>{formError}</FormAlert>

          <div className="report-content__actions">
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? 'در حال ارسال…' : 'ارسال گزارش'}
            </button>
            <p className="report-content__note">
              گزارش شما عمومی نمی‌شود؛ فقط تیم بررسی آن را می‌بیند.
            </p>
          </div>
        </form>
      )}
    </section>
  )
}
