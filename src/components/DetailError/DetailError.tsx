import { useQueryError } from '@/hooks/useQueryError'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/config/routes'
import './DetailError.css'

interface DetailErrorProps {
  queryResult: ReturnType<typeof import('@tanstack/react-query').useQuery<unknown>>
  notFoundMessage?: string
  backLink?: string
  backLabel?: string
}

export default function DetailError({
  queryResult,
  notFoundMessage = 'مورد یافت نشد',
  backLink = ROUTES.home,
  backLabel = 'بازگشت به صفحه اصلی',
}: DetailErrorProps) {
  const { isError, isNotFound, isGone, fields, refetch, statusDescription, actionLabel, isRateLimit } = useQueryError(queryResult)

  if (!isError) return null

  const isNotFoundOrGone = isNotFound || isGone
  const displayMessage = isNotFoundOrGone ? notFoundMessage : statusDescription

  return (
    <div className="detail-error" role="alert" aria-live="assertive">
      <div className="detail-error__icon" aria-hidden="true">{isNotFoundOrGone ? '🔍' : '⚠'}</div>
      <h2 className="detail-error__title">
        {isNotFoundOrGone ? 'یافت نشد' : 'خطا در بارگذاری'}
      </h2>
      <p className="detail-error__message">{displayMessage}</p>
      {Object.keys(fields).length > 0 && (
        <ul className="detail-error__fields" aria-label="جزئیات خطا">
          {Object.entries(fields).map(([field, msg]) => (
            <li key={field}><strong>{field}:</strong> {msg}</li>
          ))}
        </ul>
      )}
      <div className="detail-error__actions">
        {!isNotFoundOrGone && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={refetch}
            disabled={queryResult.isPending}
          >
            {queryResult.isPending ? 'در حال تلاش…' : actionLabel}
          </button>
        )}
        <Link to={backLink} className="btn btn--secondary">
          {backLabel}
        </Link>
      </div>
      {isRateLimit && (
        <p className="detail-error__rate-limit">
          محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.
        </p>
      )}
    </div>
  )
}