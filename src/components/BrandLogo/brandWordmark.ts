import { env } from '@/config/env'

/** نام نمایشی لوگو بدون پسوند دامنه («Hamvatan» به‌جای «Hamvatan.se»). */
export const BRAND_WORDMARK = env.appName.replace(/\.se$/i, '')
