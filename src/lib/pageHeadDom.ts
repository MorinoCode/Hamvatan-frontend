import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import type { JsonLdNode } from '@/lib/structuredData'
import type { HeadTag } from './pageHead'

/** تگ‌هایی که این ماژول جایگزینشان می‌شود (مثل سرور، هر تگ یک نسخه). */
const MANAGED_SELECTOR = [
  'link[rel="canonical"]',
  'link[rel="alternate"][hreflang]',
  'meta[name="description"]',
  'meta[property^="og:"]',
  'meta[name="robots"]',
  'meta[name="referrer"]',
  'meta[name^="twitter:"]',
].join(',')

const MARK_ATTRIBUTE = 'data-seo-head'
const JSONLD_ATTRIBUTE = 'data-hv-jsonld'
const JSONLD_SELECTOR = `script[type="application/ld+json"][${JSONLD_ATTRIBUTE}="1"]`

const JSONLD_ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
}

function serializeClientJsonLd(node: JsonLdNode): string {
  return JSON.stringify(node).replace(
    /[<>&\u2028\u2029]/g,
    (character) => JSONLD_ESCAPES[character],
  )
}

/**
 * هم‌گام‌سازی JSON-LD کلاینتی بدون حذف یا تکرار اسکریپت‌های SSR در hydration اولیه.
 * فقط تگ‌هایی که با `data-hv-jsonld="1"` ساخته شده‌اند مدیریت و پاک‌سازی می‌شوند.
 */
export function setPageJsonLd(nodes?: JsonLdNode[]): void {
  if (typeof document === 'undefined') return
  const head = document.head

  for (const element of head.querySelectorAll(JSONLD_SELECTOR)) element.remove()
  if (!nodes?.length) return

  const existingSsr = new Set(
    Array.from(
      head.querySelectorAll(`script[type="application/ld+json"]:not([${JSONLD_ATTRIBUTE}])`),
    ).map((element) => element.textContent ?? ''),
  )

  for (const node of nodes) {
    const serialized = serializeClientJsonLd(node)
    if (existingSsr.has(serialized)) continue
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute(JSONLD_ATTRIBUTE, '1')
    script.textContent = serialized
    head.appendChild(script)
  }
}

export function resetPageJsonLd(): void {
  if (typeof document === 'undefined') return
  for (const element of document.head.querySelectorAll(JSONLD_SELECTOR)) element.remove()
}

/** تگ‌های صفحه را در <head> جایگزین می‌کند؛ تکراری نمی‌سازد. */
export function setPageHead(tags: HeadTag[]): void {
  if (typeof document === 'undefined') return
  const head = document.head

  for (const element of head.querySelectorAll(MANAGED_SELECTOR)) element.remove()

  for (const tag of tags) {
    const element = document.createElement(tag.kind)
    if (tag.kind === 'link') {
      element.setAttribute('rel', tag.rel)
      if (tag.hreflang) element.setAttribute('hreflang', tag.hreflang)
      element.setAttribute('href', tag.href)
    } else {
      element.setAttribute(tag.attr, tag.name)
      element.setAttribute('content', tag.content)
    }
    element.setAttribute(MARK_ATTRIBUTE, '')
    head.appendChild(element)
  }
}

/**
 * خروج از صفحهٔ جزئیات: تگ‌های ما برداشته و توضیح پیش‌فرض سایت برمی‌گردد.
 * مقدار پیش‌فرض ثابت است (همان متن index.html)، پس نیازی به نگه‌داشتن نسخهٔ
 * قبلی نیست؛ روی صفحهٔ SSRشده هم توضیح همان خبر باقی نمی‌ماند.
 */
export function resetPageHead(): void {
  if (typeof document === 'undefined') return
  const head = document.head
  for (const element of head.querySelectorAll(`[${MARK_ATTRIBUTE}]`)) element.remove()

  // توضیح پیش‌فرض سایت؛ اگر set صفحهٔ قبلی آن را برداشته باشد دوباره ساخته می‌شود.
  let description = head.querySelector('meta[name="description"]')
  if (!description) {
    description = document.createElement('meta')
    description.setAttribute('name', 'description')
    head.appendChild(description)
  }
  description.setAttribute('content', SITE_DESCRIPTION)
}
