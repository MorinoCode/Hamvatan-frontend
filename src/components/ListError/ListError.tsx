import { useQueryError } from '@/hooks/useQueryError'
import './ListError.css'

interface ListErrorProps {
  queryResult: ReturnType<typeof import('@tanstack/react-query').useQuery<unknown>>
  emptyMessage?: string
  onResetFilters?: () => void
  showResetFilters?: boolean
}

export default function ListError({
  queryResult,
  emptyMessage: _emptyMessage = 'موردی یافت نشد',
  onResetFilters,
  showResetFilters = false,
}: ListErrorProps) {
  const { isError, isInvalidCursor, fields, refetch, statusDescription, actionLabel, isRateLimit } = useQueryError(queryResult)

  if (!isError) return null

  const showResetButton = isInvalidCursor && onResetFilters && showResetFilters

  return (
    <div className="list-error" role="alert" aria-live="assertive">
      <div className="list-error__icon" aria-hidden="true">⚠</div>
      <h3 className="list-error__title">مشکلی در بارگذاری پیش آمد</h3>
      <p className="list-error__message">{statusDescription}</p>
      {Object.keys(fields).length > 0 && (
        <ul className="list-error__fields" aria-label="جزئیات خطا">
          {Object.entries(fields).map(([field, msg]) => (
            <li key={field}><strong>{field}:</strong> {msg}</li>
          ))}
        </ul>
      )}
      <div className="list-error__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={refetch}
          disabled={queryResult.isPending}
        >
          {queryResult.isPending ? 'در حال تلاش…' : actionLabel}
        </button>
        {showResetButton && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onResetFilters}
          >
            بازگشت به صفحه اول
          </button>
        )}
      </div>
      {isRateLimit && (
        <p className="list-error__rate-limit">
          محدودیت نرخ درخواست: لطفاً چند دقیقه صبر کنید.
        </p>
      )}
    </div>
  )
}