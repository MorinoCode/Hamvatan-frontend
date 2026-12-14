/** اندازه‌های مجاز صفحه در پنل؛ مقدار دیگر در URL نادیده گرفته می‌شود. */
export const PAGE_SIZES = [20, 50, 100]

/** سقف limit در API عمومی ۵۰ است؛ سایت نباید گزینهٔ بزرگ‌تر پیشنهاد دهد (۴۲۲). */
export const PUBLIC_PAGE_SIZES = [20, 50]

/**
 * اندازهٔ پیش‌فرض صفحه در **همهٔ** فهرست‌های عمومی (خبر، کاری، متفرقه،
 * کسب‌وکار و لندینگ‌های دسته×شهر). یک مقدار برای همه، تا URL بی‌limit و کلید
 * کش SSR/کلاینت همیشه یکی باشند؛ باید عضو `PUBLIC_PAGE_SIZES` باشد.
 */
export const PUBLIC_DEFAULT_PAGE_SIZE = 20

export type ListMode = 'offset' | 'cursor'

export interface ListUrlOptions {
  prefix?: string
  defaultLimit?: number
  mode?: ListMode
  /** اندازه‌های مجاز همان فهرست؛ پیش‌فرض PAGE_SIZES است. */
  sizes?: number[]
}

export interface ListUrlState {
  mode: ListMode
  limit: number
  page: number
  offset: number
  cursor: string | null
  trail: string[]
  hasPrevious: boolean
}

// cursor سرور base64url است؛ همین الگو هم برای پارس و هم برای اعتبارسنجی مسیر استفاده می‌شود.
const CURSOR_PATTERN = /^[A-Za-z0-9_-]+$/
const TRAIL_SEPARATOR = '~'

function listKeys(prefix = '') {
  return {
    page: prefix ? `${prefix}Page` : 'page',
    limit: prefix ? `${prefix}Limit` : 'limit',
    cursor: prefix ? `${prefix}Cursor` : 'cursor',
    trail: prefix ? `${prefix}Trail` : 'trail',
  }
}

type ParamsInput = string | URLSearchParams

function toParams(input: ParamsInput): URLSearchParams {
  return new URLSearchParams(input)
}

function isCursor(value: string): boolean {
  return CURSOR_PATTERN.test(value)
}

function readCursorValue(params: URLSearchParams, key: string): string | null {
  const raw = params.get(key)
  return raw && isCursor(raw) ? raw : null
}

function readTrail(params: URLSearchParams, key: string): string[] {
  const raw = params.get(key)
  return raw ? raw.split(TRAIL_SEPARATOR).filter(isCursor) : []
}

function writeTrail(params: URLSearchParams, key: string, trail: string[]) {
  if (trail.length > 0) params.set(key, trail.join(TRAIL_SEPARATOR))
  else params.delete(key)
}

/** تعداد صفحه‌های یک فهرست offset-محور؛ همیشه حداقل ۱. */
export function pageCount(total: number, limit: number): number {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 1
  if (!Number.isFinite(total) || total <= 0) return 1
  return Math.max(1, Math.ceil(total / safeLimit))
}

/** شماره صفحه را داخل بازهٔ موجود نگه می‌دارد (لینک قدیمی/دست‌کاری‌شده). */
export function clampPage(page: number, total: number, limit: number): number {
  const last = pageCount(total, limit)
  if (!Number.isFinite(page)) return 1
  return Math.min(Math.max(1, Math.floor(page)), last)
}

/**
 * خواندن وضعیت فهرست از query string. تابعی خالص است تا بدون مرورگر هم
 * قابل تست باشد؛ hook فقط آن را به `useSearchParams` وصل می‌کند.
 *
 * ورودی نامعتبر (صفحهٔ اعشاری/غیرعددی/منفی، limit خارج از فهرست مجاز) به
 * مقدار پیش‌فرض سالم برمی‌گردد و هرگز به API فرستاده نمی‌شود.
 */
export function readListUrlState(input: ParamsInput, options: ListUrlOptions = {}): ListUrlState {
  const { prefix = '', defaultLimit = 20, mode = 'offset' } = options
  const sizes = options.sizes ?? PAGE_SIZES
  const keys = listKeys(prefix)
  const params = toParams(input)
  const rawLimit = Number(params.get(keys.limit))
  const limit = sizes.includes(rawLimit) ? rawLimit : defaultLimit

  if (mode === 'cursor') {
    const cursor = readCursorValue(params, keys.cursor)
    const trail = readTrail(params, keys.trail)
    // صفحهٔ اول cursor ندارد؛ هر cursor یعنی دست‌کم صفحهٔ ۲، حتی وقتی لینک
    // مستقیم به صفحهٔ دوم باز شده و مسیر قبلی در URL نیست.
    return {
      mode,
      limit,
      page: trail.length + (cursor ? 2 : 1),
      offset: 0,
      cursor,
      trail,
      hasPrevious: trail.length > 0 || cursor !== null,
    }
  }

  const rawPage = Number(params.get(keys.page))
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1
  return {
    mode,
    limit,
    page,
    offset: (page - 1) * limit,
    cursor: null,
    trail: [],
    hasPrevious: page > 1,
  }
}

/** تغییر اندازهٔ صفحه همیشه به صفحهٔ اول برمی‌گردد (شماره صفحه/مسیر cursor پاک می‌شود). */
export function writeListLimit(
  input: ParamsInput,
  nextLimit: number,
  options: ListUrlOptions = {},
): URLSearchParams {
  const { prefix = '', defaultLimit = 20 } = options
  const keys = listKeys(prefix)
  const params = toParams(input)
  if (nextLimit === defaultLimit) params.delete(keys.limit)
  else params.set(keys.limit, String(nextLimit))
  params.delete(keys.page)
  params.delete(keys.cursor)
  params.delete(keys.trail)
  return params
}

export function writeListPage(
  input: ParamsInput,
  nextPage: number,
  options: ListUrlOptions = {},
): URLSearchParams {
  const { prefix = '' } = options
  const params = toParams(input)
  const page = Number.isFinite(nextPage) ? Math.max(1, Math.floor(nextPage)) : 1
  if (page === 1) params.delete(listKeys(prefix).page)
  else params.set(listKeys(prefix).page, String(page))
  return params
}

/** صفحهٔ بعد: cursor فعلی به مسیر (trail) اضافه می‌شود تا «قبلی» هم در URL بماند. */
export function pushListCursor(
  input: ParamsInput,
  nextCursor: string | null,
  options: ListUrlOptions = {},
): URLSearchParams {
  const { prefix = '' } = options
  const keys = listKeys(prefix)
  const params = toParams(input)
  const current = readCursorValue(params, keys.cursor)
  const trail = readTrail(params, keys.trail)
  if (current) trail.push(current)
  if (nextCursor && isCursor(nextCursor)) params.set(keys.cursor, nextCursor)
  else params.delete(keys.cursor)
  writeTrail(params, keys.trail, trail)
  return params
}

/** صفحهٔ قبل: آخرین cursor از مسیر برمی‌گردد؛ مسیر خالی یعنی صفحهٔ اول. */
export function popListCursor(input: ParamsInput, options: ListUrlOptions = {}): URLSearchParams {
  const { prefix = '' } = options
  const keys = listKeys(prefix)
  const params = toParams(input)
  const trail = readTrail(params, keys.trail)
  const previous = trail.pop()
  if (previous) params.set(keys.cursor, previous)
  else params.delete(keys.cursor)
  writeTrail(params, keys.trail, trail)
  return params
}

/** تغییر فیلتر: صفحه/cursor پاک می‌شود، اندازهٔ صفحه می‌ماند. */
export function resetListPaging(input: ParamsInput, options: ListUrlOptions = {}): URLSearchParams {
  const { prefix = '' } = options
  const keys = listKeys(prefix)
  const params = toParams(input)
  params.delete(keys.page)
  params.delete(keys.cursor)
  params.delete(keys.trail)
  return params
}
