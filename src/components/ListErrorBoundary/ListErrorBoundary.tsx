import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { ApiError } from '@/services/apiClient'
import './ListErrorBoundary.css'

interface ListErrorBoundaryProps {
  error: Error | null
  isError: boolean
  isPlaceholderData: boolean
  onRetry: () => void
  onResetFilters?: () => void
  showResetFilters?: boolean
  children?: ReactNode
  title?: string
  description?: string
}

/**
 * خطای سطح فهرست را با پیغام Situational و دکمهٔ Retry نمایش می‌دهد.
 * فقط وقتی `isError && !isPlaceholderData` است رندر می‌شود؛ در غیر این صورت
 *Children』 render می‌شود.
 * 
 * Handles:
 * - 422 invalid_cursor: reset paging + notice
 * - 429: rate limit message + retry
 * - 500/network: generic error + retry
 * - Field errors from validation
 */
export default function ListErrorBoundary({
  error,
  isError,
  isPlaceholderData,
  onRetry,
  onResetFilters,
  showResetFilters = false,
  children,
  title,
  description,
}: ListErrorBoundaryProps) {
  const apiError = error instanceof ApiError ? error : null

  const isInvalidCursor = apiError !== null && apiError.status === 422 && apiError.code === 'invalid_cursor'
  const isRateLimit = apiError !== null && apiError.status === 429

  const statusMessage = useMemo(() => {
    if (apiError !== null) {
      switch (apiError.status) {
        case 422:
          if (apiError.code === 'invalid_cursor') return 'صفحه نامعتبر است؛ به صفحه اول بازگشتید'
          return 'فیلترها یا جست‌وجو نامعتبر است؛ مقادیر را بررسی کنید.'
        case 429:
          return 'تعداد درخواست‌ها زیاد است؛ کمی صبر کنید و دوباره تلاش کنید.'
        case 404:
          return 'فهرست یافت نشد.'
        default:
          if (apiError.status !== undefined && apiError.status >= 500) return 'خطای سرور؛ لطفاً بعداً تلاش کنید.'
          return 'خطا در بارگذاری فهرست.'
      }
    }
    return 'خطا در بارگذاری فهرست.'
  }, [apiError])

  const statusDescription = useMemo(() => {
    if (apiError !== null) {
      switch (apiError.status) {
        case 422:
          if (apiError.code === 'invalid_cursor') return 'شناسهٔ صفحه (cursor) نامعتبر است. فیلترها بازنشانی شدند.'
          return 'مقادیر ارسال‌شده برای فیلتر یا جست‌وجو نامعتبر هستند.'
        case 429:
          return 'محدودیت نرخ درخواست اعمال شده. لطفاً چند دقیقه صبر کنید.'
        case 404:
          return 'فهرست درخواستی وجود ندارد.'
        default:
          if (apiError.status !== undefined && apiError.status >= 500) return 'خطای داخلی سرور رخ داده است. تیم فنی مطلع شده است.'
          return 'نمی‌توانم آیتم‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید.'
      }
    }
    if (error instanceof Error) {
      return error.message
    }
    return 'خطای ناشناخته. لطفاً دوباره تلاش کنید.'
  }, [apiError, error])

  const fields = apiError !== null ? (apiError.fields as Record<string, string> ?? {}) : {}

  const actionLabel = isInvalidCursor ? 'بازگشت به صفحه اول' : 'تلاش دوباره'

  if (!isError || isPlaceholderData) return children ?? null

  return (
    <div className="list-error-boundary" role="alert" aria-live="assertive">
      <h2 className="list-error-boundary__title">{title ?? statusMessage}</h2>
      <p className="list-error-boundary__desc">{description ?? statusDescription}</p>
      {Object.keys(fields).length > 0 && (
        <ul className="list-error-boundary__fields" aria-label="جزئیات خطا">
          {Object.entries(fields).map(([field, msg]) => (
            <li key={field}><strong>{field}:</strong> {msg}</li>
          ))}
        </ul>
      )}
      <div className="list-error-boundary__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={onRetry}
          aria-label={isInvalidCursor ? 'بازگشت به صفحه اول و تلاش دوباره' : 'تلاش دوباره برای بارگذاری فهرست'}
        >
          {actionLabel}
        </button>
        {isInvalidCursor && onResetFilters && showResetFilters && (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onResetFilters}
          >
            بازنشانی فیلترها
          </button>
        )}
      </div>
      {isRateLimit && (
        <p className="list-error-boundary__rate-limit">
          محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.
        </p>
      )}
    </div>
  )
}