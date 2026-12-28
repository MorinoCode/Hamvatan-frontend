import type { QueryClient } from '@tanstack/react-query'
import { ROUTES } from '@/config/routes'
import { businessKeys } from '@/hooks/useBusinesses'
import { newsKeys } from '@/hooks/useNews'
import { detailCrumbs, type DetailKind } from '@/lib/detailCrumbs'
import {
  NEWS_NOT_FOUND_HEAD,
  newsCopy,
  newsDetailPath,
  newsHead,
  type NewsLocale,
} from '@/lib/newsLocale'
import { summarizeDescription } from '@/lib/pageHead'
import {
  latestNewsQuery,
  needsLatestFallback,
  pickRelatedNews,
  relatedNewsQuery,
} from '@/lib/relatedNews'
import { coverPreload } from '@/lib/responsiveImage'
import { movedListingPath } from '@/lib/slugMoved'
import { breadcrumbNode, localBusinessNode, newsArticleNode, organizationNode } from '@/lib/structuredData'
import { fetchBusinesses, fetchBusinessItem } from '@/services/businessesService'
import { fetchNews, fetchNewsItem } from '@/services/newsService'
import type { Business, CursorPage, ListQuery, NewsItem } from '@/types'
import { prefetchClassifiedDetail, prefetchJobDetail } from './detailListings'
import {
  DEFAULT_DESCRIPTION,
  NUMERIC_ID_PATTERN,
  cachedNewsCategories,
  genericMeta,
  isApiNotFound,
  missingDetailResult,
  prefetch,
  prefetchAds,
  type SsrResult,
} from './shared'

async function prefetchNewsDetail(
  queryClient: QueryClient,
  slug: string,
  pathname: string,
  origin: string,
  locale: NewsLocale,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, newsKeys.item(slug), () => fetchNewsItem(slug)),
    prefetchAds(queryClient),
  ])
  const item = queryClient.getQueryData<NewsItem>(newsKeys.item(slug))
  if (!item) {
    const movedTo = movedListingPath(queryClient.getQueryState(newsKeys.item(slug))?.error)
    if (movedTo) {
      return {
        meta: {
          title: 'این خبر نشانی تازه‌ای دارد',
          description: 'نشانی قدیمی این خبر به نشانی تازهٔ همان خبر منتقل شده است.',
          type: 'website',
        },
        jsonLd: [],
        status: 404,
        canonicalPath: null,
        redirect: locale === 'sv' ? `${movedTo}/sv` : movedTo,
        redirectStatus: 301,
      }
    }
    return {
      meta: { ...NEWS_NOT_FOUND_HEAD, type: 'website' },
      jsonLd: [],
      status: 404,
      canonicalPath: null,
    }
  }

  const head = newsHead(item, locale)
  const copy = newsCopy(item, locale)
  if (locale === 'sv' && !copy.hasSwedish) {
    return {
      meta: { title: head.title, description: head.description, type: 'article' },
      jsonLd: [],
      redirect: newsDetailPath(item.slug, 'fa'),
    }
  }

  const localized = { ...item, title: copy.title, excerpt: copy.excerpt }
  const related = relatedNewsQuery(item.category)
  await prefetch(queryClient, newsKeys.list(related), () => fetchNews(related))
  const topical = pickRelatedNews(
    queryClient.getQueryData<CursorPage<NewsItem>>(newsKeys.list(related))?.items,
    item,
  )
  if (needsLatestFallback(topical)) {
    const latest = latestNewsQuery()
    await prefetch(queryClient, newsKeys.list(latest), () => fetchNews(latest))
  }

  const categoryName = cachedNewsCategories(queryClient).find(
    (entry) => entry.slug === item.category,
  )?.name
  const svCategoryName =
    head.locale === 'sv' ? item.categoryNameSv?.trim() || undefined : undefined
  const crumbs =
    svCategoryName && item.category
      ? [
          { name: 'خانه', path: '/' },
          { name: 'اخبار', path: ROUTES.news() },
          { name: svCategoryName, path: ROUTES.news(item.category) },
          { name: copy.title, path: pathname },
        ]
      : detailCrumbs('news', pathname, copy.title)

  return {
    meta: {
      title: head.title,
      description: head.description,
      type: 'article',
      image: head.image,
      preloadImage: coverPreload(head.image),
    },
    jsonLd: [
      breadcrumbNode(crumbs, origin),
      newsArticleNode(
        localized,
        { origin, url: newsDetailPath(item.slug, locale) },
        svCategoryName ?? categoryName,
        head.locale,
      ),
      organizationNode(origin),
    ],
    canonicalPath: newsDetailPath(item.slug, locale),
    locale: head.locale,
    alternates: head.alternates,
  }
}

async function prefetchBusinessDetail(
  queryClient: QueryClient,
  slug: string,
  pathname: string,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, businessKeys.item(slug), () => fetchBusinessItem(slug)),
    prefetchAds(queryClient),
  ])
  const business = queryClient.getQueryData<Business>(businessKeys.item(slug))
  if (!business) {
    const movedTo = movedListingPath(queryClient.getQueryState(businessKeys.item(slug))?.error)
    if (movedTo) {
      return {
        meta: {
          title: 'این کسب‌وکار نشانی تازه‌ای دارد',
          description: 'نشانی قدیمی این کسب‌وکار به نشانی تازهٔ همان پروفایل منتقل شده است.',
          type: 'website',
        },
        jsonLd: [],
        status: 404,
        canonicalPath: null,
        redirect: movedTo,
        redirectStatus: 301,
      }
    }
    const notFound = isApiNotFound(queryClient.getQueryState(businessKeys.item(slug))?.error)
    return notFound ? missingDetailResult('کسب‌وکار') : { meta: genericMeta('کسب‌وکار'), jsonLd: [] }
  }
  if (NUMERIC_ID_PATTERN.test(slug) && business.slug && business.slug !== slug) {
    return {
      meta: genericMeta(business.name),
      jsonLd: [],
      canonicalPath: null,
      redirect: ROUTES.businessDetail(business.slug),
      redirectStatus: 301,
    }
  }
  if (business.category) {
    const relatedParams: ListQuery = { category: business.category, limit: 4 }
    await prefetch(queryClient, businessKeys.list(relatedParams), () =>
      fetchBusinesses(relatedParams),
    )
  }
  return {
    meta: {
      title: business.name,
      description:
        summarizeDescription(business.tagline?.trim() || business.description?.[0]) ||
        DEFAULT_DESCRIPTION,
      type: 'profile',
      ...(business.logoUrl ? { image: business.logoUrl } : {}),
    },
    jsonLd: [
      breadcrumbNode(detailCrumbs('businesses', pathname, business.name), origin),
      localBusinessNode(business, { origin, url: pathname }),
    ],
  }
}

export function prefetchDetail(
  queryClient: QueryClient,
  kind: DetailKind,
  slug: string,
  pathname: string,
  origin: string,
  locale: NewsLocale = 'fa',
  categoriesPromise: Promise<unknown> = Promise.resolve(),
): Promise<SsrResult> {
  if (kind === 'news') {
    return prefetchNewsDetail(queryClient, slug, pathname, origin, locale, categoriesPromise)
  }
  if (kind === 'jobs') {
    return prefetchJobDetail(queryClient, slug, pathname, origin, categoriesPromise)
  }
  if (kind === 'classifieds') {
    return prefetchClassifiedDetail(queryClient, slug, pathname, origin, categoriesPromise)
  }
  return prefetchBusinessDetail(queryClient, slug, pathname, origin, categoriesPromise)
}
