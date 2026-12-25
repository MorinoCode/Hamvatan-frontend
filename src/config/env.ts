// دسترسی به متغیرهای محیطی فقط از این فایل انجام می‌شود
// تا تغییر نام یا افزودن متغیر جدید یک‌جا مدیریت شود.

import { APP_NAME } from '@/config/brand'

function read(key: string, fallback: string): string {
  const value: unknown = import.meta.env[key]
  return typeof value === 'string' ? value : fallback
}

function deriveApiOrigin(apiBaseUrl: string): string {
  if (!/^https?:\/\//i.test(apiBaseUrl)) return ''
  try {
    return new URL(apiBaseUrl).origin
  } catch {
    return ''
  }
}

const apiBaseUrl = read('VITE_API_BASE_URL', '/api').replace(/\/+$/, '')

export const env = {
  apiBaseUrl,
  // در بیلد وب نسبی ('') است؛ در بیلد Capacitor (https://hamvatan.se/api) مبدأ مطلق می‌شود
  // تا مسیرهای /api/media/... در WebView به localhost اشاره نکنند.
  apiOrigin: deriveApiOrigin(apiBaseUrl),
  isDev: import.meta.env.DEV,
  // نام پلتفرم با املای سوئدی؛ تنها منبعش `config/brand.ts` است.
  appName: APP_NAME,
}
