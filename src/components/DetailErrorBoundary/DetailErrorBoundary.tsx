import type { ReactNode } from 'react'
import { useEffect, useMemo } from 'react'
import { ApiError } from '@/services/apiClient'
import './DetailErrorBoundary.css'

interface DetailErrorBoundaryProps {
  error: Error | null
  isError: boolean
  isPlaceholderData: boolean
  onRetry: () => void
  onNotFound?: () => void
  children?: ReactNode
  title?: string
  description?: string
}

/**
 * خطای سطح جزئیات را با پیغام Situational و دکمهٔ Retry نمایش می‌دهد.
 * 404/410 → NotFound (optional callback), 429 → rate limit, 422 → invalid, 500 → generic.
 * فقط وقتی `isError && !isPlaceholderData` است رندر می‌شود.
 */
export default function DetailErrorBoundary({
  error,
  isError,
  isPlaceholderData,
  onRetry,
  onNotFound,
  children,
  title,
  description,
}: DetailErrorBoundaryProps) {
  const apiError = error instanceof ApiError ? error : null

  const isNotFound = apiError !== null && (apiError.status === 404 || apiError.status === 410)
  const isRateLimit = apiError !== null && apiError.status === 429

  const statusMessage = useMemo(() => {
    if (apiError !== null) {
      switch (apiError.status) {
        case 410:
          return 'این آگهی منقضی شده است'
        case 422:
          return 'درخواست نامعتبر است.'
        case 429:
          return 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.'
        case 404:
          return 'این مورد یافت نشد.'
        default:
          if (apiError.status !== undefined && apiError.status >= 500) return 'خطای سرور؛ لطفاً بعداً تلاش کنید.'
          return 'خطا در بارگذاری جزئیات.'
      }
    }
    return 'خطا در بارگذاری جزئیات.'
  }, [apiError])

  const statusDescription = useMemo(() => {
    if (apiError !== null) {
      switch (apiError.status) {
        case 410:
          return 'این آگهی منقضی شده و دیگر قابل نمایش نیست. می‌توانید آگهی‌های مشابه را ببینید.'
        case 422:
          return 'پارامترهای درخواست نامعتبر هستند.'
        case 429:
          return 'محدودیت نرخ درخواست اعمال شده. لطفاً چند دقیقه صبر کنید.'
        case 404:
          return 'مورد درخواستی وجود ندارد یا حذف شده است.'
        default:
          if (apiError.status !== undefined && apiError.status >= 500) return 'خطای داخلی سرور رخ داده است. تیم فنی مطلع شده است.'
          return 'نمی‌توانم جزئیات را بارگذاری کنم. لطفاً دوباره تلاش کنید.'
      }
    }
    if (error instanceof Error) {
      return error.message
    }
    return 'خطای ناشناخته. لطفاً دوباره تلاش کنید.'
  }, [apiError, error])

  const fields = apiError !== null ? (apiError.fields as Record<string, string> ?? {}) : {}

  const actionLabel = onNotFound && isNotFound ? 'بازگشت' : 'تلاش دوباره'

  useEffect(() => {
    if (isError && !isPlaceholderData && isNotFound && onNotFound) {
      onNotFound()
    }
  }, [isError, isPlaceholderData, isNotFound, onNotFound])

  if (!isError || isPlaceholderData) return children ?? null

  if (isNotFound && onNotFound) {
    return null
  }

  return (
    <div className="detail-error-boundary" role="alert" aria-live="assertive">
      <h2 className="detail-error-boundary__title">{title ?? statusMessage}</h2>
      <p className="detail-error-boundary__desc">{description ?? statusDescription}</p>
      {Object.keys(fields).length > 0 && (
        <ul className="detail-error-boundary__fields" aria-label="جزئیات خطا">
          {Object.entries(fields).map(([field, msg]) => (
            <li key={field}><strong>{field}:</strong> {msg}</li>
          ))}
        </ul>
      )}
      <div className="detail-error-boundary__actions">
        {(!isNotFound || !onNotFound) && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={onRetry}
            aria-label="تلاش دوباره برای بارگذاری جزئیات"
          >
            {actionLabel}
          </button>
        )}
      </div>
      {isRateLimit && (
        <p className="detail-error-boundary__rate-limit">
          محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.
        </p>
      )}
    </div>
  )
}