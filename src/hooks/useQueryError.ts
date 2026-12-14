import { useMemo } from 'react'
import { ApiError } from '@/services/apiClient'

export interface QueryErrorState {
  isError: boolean
  error: Error | null
  isPlaceholderData: boolean
  refetch: () => void
  statusMessage: string
  statusDescription: string
  fields: Record<string, string>
  isInvalidCursor: boolean
  isRateLimit: boolean
  isServerError: boolean
  isNotFound: boolean
  isGone: boolean
  actionLabel: string
}

/**
 * استخراج یکپارچه وضعیت خطا از نتایج React Query (TanStack Query).
 * خطاهای ApiError را به پیام‌های مناسب فارسی تبدیل می‌کند و فیلدهای اعتبارسنجی
 * را جدا می‌کند تا در UI قابل نمایش باشند.
 */
export function useQueryError<T>(
  query: {
    isError: boolean
    error: Error | null
    isPlaceholderData: boolean
    refetch: () => void
    data?: T
  }
): QueryErrorState {
  const isError = query.isError
  const error = query.error
  const isPlaceholderData = query.isPlaceholderData

  const apiError = error instanceof ApiError ? error : null

  const isInvalidCursor = useMemo(
    () => apiError !== null && apiError.status === 422 && apiError.code === 'invalid_cursor',
    [apiError]
  )

  const isRateLimit = useMemo(
    () => apiError !== null && apiError.status === 429,
    [apiError]
  )

  const isServerError = useMemo(
    () => apiError !== null && apiError.status !== undefined && apiError.status >= 500,
    [apiError]
  )

  const isNotFound = useMemo(
    () => apiError !== null && apiError.status === 404,
    [apiError]
  )

  const isGone = useMemo(
    () => apiError !== null && apiError.status === 410,
    [apiError]
  )

  const fields = useMemo(() => {
    if (apiError !== null) {
      return (apiError.fields as Record<string, string>) ?? {}
    }
    return {}
  }, [apiError])

  const statusMessage = useMemo(() => {
    if (apiError !== null) {
      switch (apiError.status) {
        case 422:
          if (apiError.code === 'invalid_cursor') return 'صفحه نامعتبر است؛ به صفحه اول بازگشتید'
          return 'فیلترها یا جست‌وجو نامعتبر است؛ مقادیر را بررسی کنید.'
        case 429:
          return 'تعداد درخواست‌ها زیاد است؛ کمی صبر کنید و دوباره تلاش کنید.'
        case 404:
          return 'مورد یافت نشد.'
        case 410:
          return 'این مورد منقضی شده است.'
        default:
          if (apiError.status !== undefined && apiError.status >= 500) return 'خطای سرور؛ لطفاً بعداً تلاش کنید.'
          return 'خطا در بارگذاری.'
      }
    }
    return 'خطا در بارگذاری.'
  }, [apiError])

  const statusDescription = useMemo(() => {
    if (apiError !== null) {
      switch (apiError.status) {
        case 422:
          if (apiError.code === 'invalid_cursor')
            return 'شناسهٔ صفحه (cursor) نامعتبر است. فیلترها بازنشانی شدند.'
          return 'مقادیر ارسال‌شده برای فیلتر یا جست‌وجو نامعتبر هستند.'
        case 429:
          return 'محدودیت نرخ درخواست اعمال شده. لطفاً چند دقیقه صبر کنید.'
        case 404:
          return 'مورد درخواستی وجود ندارد یا حذف شده است.'
        case 410:
          return 'این مورد منقضی شده و دیگر قابل نمایش نیست.'
        default:
          if (apiError.status !== undefined && apiError.status >= 500)
            return 'خطای داخلی سرور رخ داده است. تیم فنی مطلع شده است.'
          return 'نمی‌توانم داده‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید.'
      }
    }
    if (error instanceof Error) {
      return error.message
    }
    return 'خطای ناشناخته. لطفاً دوباره تلاش کنید.'
  }, [apiError, error])

  const actionLabel = isInvalidCursor ? 'بازگشت به صفحه اول' : 'تلاش دوباره'

  return {
    isError,
    error,
    isPlaceholderData,
    refetch: query.refetch,
    statusMessage,
    statusDescription,
    fields,
    isInvalidCursor,
    isRateLimit,
    isServerError,
    isNotFound,
    isGone,
    actionLabel,
  }
}

/**
 * Hook ساده‌تر برای صفحات جزئیات (Detail pages) که نیاز به هندل کردن 404/410 جداگانه دارند.
 */
export function useDetailError(
  query: {
    isError: boolean
    error: Error | null
    isPlaceholderData: boolean
    refetch: () => void
  }
): QueryErrorState & { onNotFound: () => void } {
  const base = useQueryError(query)

  return {
    ...base,
    onNotFound: () => {
      // برای صفحات جزئیات، 404/410 به EmptyState هدایت می‌شوند
    },
  }
}