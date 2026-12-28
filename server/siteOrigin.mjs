/**
 * مبدأ عمومی سایت (scheme://host) — تنها منبع `canonical`، `og:url`، hreflang،
 * `sitemap.xml`، `robots.txt` و فید Atom.
 *
 * چرا این ماژول وجود دارد: پیش از این `origin.mjs` وقتی `SITE_ORIGIN` تنظیم
 * نبود، مبدأ را از هدر `Host` درخواست می‌ساخت. نتیجه این بود که
 * `www.example.se` و `example.se` دو canonical متفاوت می‌گرفتند و
 * `sitemap.xml` هم به همان هاستی اشاره می‌کرد که ربات با آن آمده بود — یعنی
 * دو نسخهٔ کامل سایت از دید موتور جست‌وجو.
 *
 * قاعده:
 *   - اگر `SITE_ORIGIN` صریح داده شده باشد، همان حقیقت است (با نرمال‌سازی
 *     جزئی: بدون اسلش انتهایی، بدون `www`، https).
 *   - وگرنه مبدأ از درخواست ساخته می‌شود، ولی **نرمال‌شده**: `www` حذف و
 *     پروتکل برای هر هاست غیرلوکال https می‌شود. پس حتی اگر لبه اشتباه تنظیم
 *     شده باشد، همهٔ هاست‌ها و پروتکل‌ها یک canonical می‌بینند.
 *
 * ریدایرکت ۳۰۱ www→apex و http→https همچنان کار لبه (پروکسی/CDN) است؛ این
 * ماژول فقط تضمین می‌کند سیگنال‌های سئوی خود سایت هرگز دو نسخه نشوند.
 */

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
const PORT_SUFFIX = /:\d{1,5}$/
// هدر Host/X-Forwarded-Host ورودی بیرونی است و در canonical/JSON-LD/Location
// می‌نشیند؛ هر چیزی جز hostname (یا IPv6 براکتی) + پورت اختیاری رد می‌شود.
const SAFE_HOST = /^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:.]+\])(?::\d{1,5})?$/

function stripWww(host) {
  return host.replace(/^www\./, '')
}

/** هاست محلی (برای اجازهٔ http در توسعه). */
export function isLoopbackHost(host) {
  const bare = String(host ?? '')
    .trim()
    .toLowerCase()
    .replace(PORT_SUFFIX, '')
    .replace(/^\[|\]$/g, '')
  return LOOPBACK_HOSTS.has(bare) || LOOPBACK_HOSTS.has(`[${bare}]`)
}

/**
 * نرمال‌سازی `SITE_ORIGIN` اپراتور: اسلش انتهایی، `www` و پروتکل ناامن حذف
 * می‌شوند. ورودی نامعتبر رشتهٔ خالی می‌دهد تا فراخوان به مسیر «مشتق از
 * درخواست» برگردد، نه به یک مبدأ خراب.
 */
export function normalizeSiteOrigin(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''

  let url
  try {
    url = new URL(raw.includes('://') ? raw : `https://${raw}`)
  } catch {
    return ''
  }
  if (!url.hostname || (url.protocol !== 'http:' && url.protocol !== 'https:')) return ''

  const hostname = stripWww(url.hostname.toLowerCase())
  const port = url.port ? `:${url.port}` : ''
  // http فقط برای هاست محلی می‌ماند؛ بقیه همیشه https (همان قاعدهٔ سئو).
  const proto = url.protocol === 'http:' && !isLoopbackHost(hostname) ? 'https:' : url.protocol
  return `${proto}//${hostname}${port}`
}

/**
 * مبدأ canonشده از هدرهای درخواست، وقتی `SITE_ORIGIN` تنظیم نشده است.
 *
 * - `x-forwarded-host` بر `host` مقدم است: پشت CDN، `Host` می‌تواند هاست داخلی
 *   باشد و دامنهٔ عمومی فقط در هدر فورواردی است. مقدار اول لیست (چند پروکسی)
 *   برداشته می‌شود.
 * - `www` حذف می‌شود و برای هر هاست غیرلوکال پروتکل https فرض می‌شود، حتی اگر
 *   پروکسی `x-forwarded-proto: http` بفرستد (TLS در لبه تمام می‌شود)؛ وگرنه
 *   canonical روی نشانی http ساخته می‌شد.
 */
export function originFromRequest(headers = {}, { trustForwarded = true } = {}) {
  const forwardedHost = trustForwarded
    ? String(headers['x-forwarded-host'] ?? '').split(',')[0].trim()
    : ''
  const rawHost = (forwardedHost || String(headers.host ?? '')).trim().toLowerCase()
  if (!SAFE_HOST.test(rawHost)) return ''

  const hostname = rawHost.replace(PORT_SUFFIX, '')

  const forwardedProto = trustForwarded
    ? String(headers['x-forwarded-proto'] ?? '')
        .split(',')[0]
        .trim()
        .toLowerCase()
    : ''
  const proto = isLoopbackHost(hostname) ? (forwardedProto === 'https' ? 'https' : 'http') : 'https'

  return `${proto}://${stripWww(rawHost)}`
}

/**
 * مبدأ نهایی یک درخواست: `SITE_ORIGIN` اگر تنظیم شده، وگرنه نسخهٔ نرمال‌شدهٔ
 * هدرها. `fallback` فقط برای اجرای محلی بدون هیچ هدری (مثلاً تست مستقیم).
 */
export function siteOriginFor(configuredOrigin, headers = {}, fallback = '', options = {}) {
  return configuredOrigin || originFromRequest(headers, options) || fallback
}
