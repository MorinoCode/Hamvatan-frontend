// دسترسی به متغیرهای محیطی فقط از این فایل انجام می‌شود
// تا تغییر نام یا افزودن متغیر جدید یک‌جا مدیریت شود.

import { APP_NAME } from '@/config/brand'

function read(key: string, fallback: string): string {
  const value: unknown = import.meta.env[key]
  return typeof value === 'string' ? value : fallback
}

export const env = {
  apiBaseUrl: read('VITE_API_BASE_URL', '/api'),
  isDev: import.meta.env.DEV,
  // نام پلتفرم با املای سوئدی؛ تنها منبعش `config/brand.ts` است.
  appName: APP_NAME,
}
