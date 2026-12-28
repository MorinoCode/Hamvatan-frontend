import { APP_NAME } from '@/config/brand'
import { SITE_DESCRIPTION } from '@/lib/siteCopy'
import { safeTargetUrl } from '@/lib/url'

export type JsonLdNode = {
  '@context': 'https://schema.org'
  '@type': string | string[]
  [key: string]: unknown
}

export interface PageTarget {
  /** مبدأ مطلق، مثل `https://hamvatan.se`؛ خالی یعنی نشانی نسبی. */
  origin: string
  /** مسیر همان صفحه (بدون مبدأ). */
  url: string
}

export interface Crumb {
  name: string
  path: string
}

export interface ItemListEntry {
  url: string
  name?: string
}

export const LANGUAGE = 'fa-IR'
export const COUNTRY = 'SE'
export const PUBLISHER_LOGO_PATH = '/brand-logo.png'
export const SITE_SEARCH_PATH = '/news'

/** ریشهٔ بدون اسلش انتهایی + مسیر با اسلش ابتدایی؛ نشانی مطلق http(s) دست‌نخورده/نرمال برمی‌گردد. */
export function absoluteUrl(origin: string, pathname: string): string {
  const root = String(origin ?? '').replace(/\/+$/, '')
  if (!pathname) return root || '/'
  if (/^https?:\/\//i.test(pathname)) {
    try {
      return new URL(pathname).toString()
    } catch {
      return pathname
    }
  }
  const suffix = pathname.startsWith('/') ? pathname : `/${pathname}`
  return root ? `${root}${suffix}` : suffix
}

/** نشانی امن تصویر/لوگو: مسیر نسبی روی origin مطلق می‌شود و پروتکل‌های خطرناک حذف می‌شوند. */
export function safeMediaUrl(value: string | null | undefined, origin: string): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return absoluteUrl(origin, trimmed)
  }
  const safe = safeTargetUrl(trimmed)
  return safe ? absoluteUrl(origin, safe) : undefined
}

/** تاریخ معتبر → ISO؛ هر چیز دیگر → null (فیلد حذف می‌شود، نه جعل). */
export function isoDateTime(value?: string | null): string | null {
  if (!value) return null
  const at = new Date(value)
  return Number.isNaN(at.getTime()) ? null : at.toISOString()
}

/** حذف بازگشتی کلیدهای خالی تا خروجی JSON-LD فقط دادهٔ واقعی داشته باشد. */
export function compact<T>(value: T): T {
  const cleaned = (input: unknown): unknown => {
    if (Array.isArray(input)) {
      return input.map(cleaned).filter((item) => item !== undefined && item !== null && item !== '')
    }
    if (input && typeof input === 'object' && !(input instanceof Date)) {
      const out: Record<string, unknown> = {}
      for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
        if (raw === undefined || raw === null) continue
        const item = cleaned(raw)
        if (item === undefined || item === null || item === '') continue
        out[key] = item
      }
      return out
    }
    return input
  }
  return cleaned(value) as T
}

function logoNode(origin: string) {
  return {
    '@type': 'ImageObject',
    url: absoluteUrl(origin, PUBLISHER_LOGO_PATH),
    width: 512,
    height: 512,
  }
}

export function siteRoot(origin: string): string {
  return absoluteUrl(origin, '/').replace(/\/+$/, '')
}

export function organizationRef(origin: string) {
  return { '@id': `${siteRoot(origin)}/#organization` }
}

export function organizationNode(origin: string): JsonLdNode {
  const root = siteRoot(origin)
  return compact({
    '@context': 'https://schema.org',
    '@type': ['Organization', 'NewsMediaOrganization'],
    '@id': `${root}/#organization`,
    name: APP_NAME,
    url: root,
    description: SITE_DESCRIPTION,
    logo: logoNode(origin),
    publishingPrinciples: absoluteUrl(origin, '/about'),
    termsOfService: absoluteUrl(origin, '/terms'),
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      url: absoluteUrl(origin, '/support'),
      availableLanguage: ['Persian', 'Swedish', 'English'],
    },
    knowsLanguage: ['fa-IR', 'sv-SE'],
    areaServed: { '@type': 'Country', name: 'Sweden' },
  })
}

export function websiteNode(origin: string): JsonLdNode {
  const root = siteRoot(origin)
  return compact({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${root}/#website`,
    name: APP_NAME,
    url: root,
    description: SITE_DESCRIPTION,
    inLanguage: LANGUAGE,
    publisher: { '@id': `${root}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: absoluteUrl(origin, `${SITE_SEARCH_PATH}?q={search_term_string}`),
        httpMethod: 'GET',
      },
      'query-input': 'required name=search_term_string',
    },
  })
}

export function itemListNode(
  name: string,
  url: string,
  entries: ItemListEntry[],
): JsonLdNode | null {
  if (!entries.length) return null
  return compact({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    url,
    numberOfItems: entries.length,
    itemListElement: entries.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: entry.url,
      name: entry.name,
    })),
  })
}

export function breadcrumbNode(crumbs: Crumb[], origin: string): JsonLdNode {
  const node: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(origin, crumb.path),
    })),
  }
  return compact(node)
}
