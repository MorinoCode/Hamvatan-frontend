/**
 * سازندهٔ داده ساختاریافته (schema.org / JSON-LD) برای صفحه‌های SSR.
 * پیاده‌سازی در ماژول‌های `structuredData/core.ts` و `structuredData/entities.ts`.
 */
export {
  PUBLISHER_LOGO_PATH,
  SITE_SEARCH_PATH,
  absoluteUrl,
  breadcrumbNode,
  compact,
  isoDateTime,
  itemListNode,
  organizationNode,
  websiteNode,
  type Crumb,
  type ItemListEntry,
  type JsonLdNode,
  type PageTarget,
} from './structuredData/core'

export {
  jobPostingNode,
  localBusinessNode,
  newsArticleNode,
  productOfferNode,
} from './structuredData/entities'
