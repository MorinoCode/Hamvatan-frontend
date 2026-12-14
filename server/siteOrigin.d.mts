/** `www.example.se` → `example.se`؛ کوچک‌سازی و حذف `www`. */
export function canonicalHostname(host: string): string

/** هاست محلی (برای اجازهٔ http در توسعه). */
export function isLoopbackHost(host: string): boolean

/**
 * نرمال‌سازی `SITE_ORIGIN`: بدون اسلش انتهایی، بدون `www`، https برای
 * هاست غیرلوکال. ورودی خالی/نامعتبر رشتهٔ خالی می‌دهد.
 */
export function normalizeSiteOrigin(value: unknown): string

/**
 * مبدأ نرمال‌شده از هدرهای درخواست (`x-forwarded-host` بر `host` مقدم است)،
 * وقتی `SITE_ORIGIN` تنظیم نشده: `www` حذف و برای هاست غیرلوکال https فرض
 * می‌شود.
 */
export function originFromRequest(headers?: Record<string, unknown>): string

/** مبدأ نهایی: مقدار صریح، وگرنه از هدرها، وگرنه `fallback`. */
export function siteOriginFor(
  configuredOrigin: string,
  headers?: Record<string, unknown>,
  fallback?: string,
): string
