import axios, { type AxiosRequestConfig } from 'axios'
import { env } from '@/config/env'
import type { FieldErrors } from '@/types'

/** خطای یکسان همه درخواست‌ها: پیام فارسی + کد و فیلدهای سرور. */
export class ApiError extends Error {
  status?: number
  code?: string
  fields?: FieldErrors
  /** دادهٔ ساخت‌یافتهٔ اختیاری سرور؛ مثل جزئیات آگهی منقضی در پاسخ ۴۱۰. */
  details?: unknown

  constructor(
    message: string,
    options: { status?: number; code?: string; fields?: FieldErrors; details?: unknown } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.fields = options.fields
    this.details = options.details
  }
}

/** گزینه‌های مشترک درخواست: اتصال AbortSignal از React Query/effect تا ناوبری بعدی درخواست قبلی را قطع کند. */
export interface RequestOptions {
  signal?: AbortSignal
}

interface ErrorResponseBody {
  message?: string
  code?: string
  fields?: FieldErrors
  details?: unknown
}

export interface AppGateNotice {
  status: 'force' | 'maintenance'
  message?: string | null
  storeUrl?: string | null
}

let nativeHeadersProvider: (() => Record<string, string>) | null = null
let appGateHandler: ((notice: AppGateNotice) => void) | null = null

export function setNativeHeadersProvider(provider: (() => Record<string, string>) | null) {
  nativeHeadersProvider = provider
}

export function setAppGateHandler(handler: ((notice: AppGateNotice) => void) | null) {
  appGateHandler = handler
}

const CANCELED_CODE = 'canceled'

/** درخواست با AbortController قطع شده است؛ نه خطای شبکه و نه خطای سرور. */
export function isCanceledError(error: unknown): boolean {
  if (error instanceof ApiError) return error.code === CANCELED_CODE
  if (!error || typeof error !== 'object') return false
  const candidate = error as { code?: string; name?: string; __CANCEL__?: boolean }
  return (
    candidate.__CANCEL__ === true ||
    candidate.code === 'ERR_CANCELED' ||
    candidate.name === 'CanceledError' ||
    candidate.name === 'AbortError'
  )
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error

  // قطع عمدی درخواست (signal.abort) نباید «ارتباط با سرور برقرار نشد» گزارش شود.
  if (isCanceledError(error)) return new ApiError('درخواست لغو شد', { code: CANCELED_CODE })

  const response = (error as { response?: { status?: number; data?: ErrorResponseBody } })?.response
  const status = response?.status
  const data = response?.data
  const message =
    data?.message ?? (status ? `خطای سرور (${status})` : 'ارتباط با سرور برقرار نشد')

  // code و fields برای نمایش خطای هر فیلد در فرم‌ها لازم‌اند.
  return new ApiError(message, {
    status,
    code: data?.code,
    fields: data?.fields,
    details: data?.details,
  })
}

function csrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined
  const match = document.cookie.match(/(?:^|;\s*)tillsamans_csrf=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : undefined
}

// تنها نقطه‌ای که axios ساخته می‌شود. توکن/هدر مشترک و لاگ خطا
// اگر روزی لازم شد، همین‌جا اضافه می‌شود؛ صفحات مستقیماً axios صدا نمی‌زنند.
const client = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  // نشست در کوکی HttpOnly است؛ مرورگر باید آن را همراه درخواست بفرستد.
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  config.headers = config.headers ?? {}
  if (nativeHeadersProvider) {
    const nativeHeaders = nativeHeadersProvider()
    for (const [key, value] of Object.entries(nativeHeaders)) {
      config.headers[key] = value
    }
  }
  const method = (config.method ?? 'get').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const token = csrfToken()
    if (token) {
      config.headers['X-CSRF-Token'] = token
    }
  }
  return config
})

/**
 * فقط برای رندر سمت سرور: مرورگر از مسیر نسبی `/api` استفاده می‌کند، اما
 * فرآیند Node باید آدرس مطلق همان API را بداند.
 */
export function setApiBaseUrl(url: string) {
  client.defaults.baseURL = url
}

client.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error)
    if (appGateHandler) {
      const details = apiError.details as { storeUrl?: string | null } | undefined
      if (apiError.status === 426 && apiError.code === 'upgrade_required') {
        appGateHandler({
          status: 'force',
          message: apiError.message,
          storeUrl: details?.storeUrl ?? null,
        })
      } else if (apiError.status === 503 && apiError.code === 'maintenance') {
        appGateHandler({
          status: 'maintenance',
          message: apiError.message,
          storeUrl: null,
        })
      }
    }
    return Promise.reject(apiError)
  },
)

// پاسخ‌ها فقط بدنه JSON را برمی‌گردانند؛ نوع بدنه با ژنریک هر فراخوانی مشخص می‌شود.
export const apiClient = {
  get: async <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    const response = await client.get<T>(url, config)
    return response.data
  },
  post: async <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> => {
    const response = await client.post<T>(url, data, config)
    return response.data
  },
  patch: async <T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> => {
    const response = await client.patch<T>(url, data, config)
    return response.data
  },
  delete: async <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    const response = await client.delete<T>(url, config)
    return response.data
  },
}
