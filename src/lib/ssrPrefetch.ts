import type { QueryClient } from '@tanstack/react-query'
import type { DetailKind } from '@/lib/detailCrumbs'
import { swedishNewsSlug } from '@/lib/newsLocale'
import { prefetchDetail } from './ssrPrefetch/details'
import {
  prefetchBusinessesList,
  prefetchClassifiedsList,
  prefetchHome,
  prefetchJobsList,
  prefetchLanding,
  prefetchNewsCategory,
  prefetchNewsList,
} from './ssrPrefetch/lists'
import {
  decodeSegment,
  genericMeta,
  normalize,
  prefetchNewsCategories,
  type SsrMeta,
  type SsrResult,
} from './ssrPrefetch/shared'
import { matchNoPrefetchRoute, matchPublicStaticRoute } from './ssrPrefetch/staticRoutes'

export type { SsrMeta, SsrResult }

const DETAIL_PATTERN = /^\/(news|jobs|classifieds|businesses)\/([^/]+)$/
const NEWS_CATEGORY_PATTERN = /^\/news\/category\/([^/]+)$/
const LANDING_PATTERN = /^\/(jobs|businesses)\/([^/]+)\/([^/]+)$/

/**
 * پیش‌بارگذاری دادهٔ همان URL قبل از رندر سمت سرور.
 * پیاده‌سازی دامنه‌ها در ماژول‌های `ssrPrefetch/{shared,staticRoutes,lists,details}.ts`.
 */
export async function prefetchRoute(
  queryClient: QueryClient,
  rawUrl: string,
  origin = '',
): Promise<SsrResult> {
  const url = new URL(rawUrl, 'http://ssr.local')
  const pathname = normalize(url.pathname)
  const search = url.searchParams

  // مسیرهای خصوصی/توکن‌دار و `/sv/*` پیش از شروع هر prefetch برمی‌گردند تا
  // درخواست بی‌دلیل و تایمر معلق در SSR ساخته نشود.
  const noPrefetch = matchNoPrefetchRoute(pathname)
  if (noPrefetch) return noPrefetch

  if (pathname === '/') {
    return prefetchHome(queryClient, origin)
  }

  const categoriesPromise = prefetchNewsCategories(queryClient)

  const newsCategoryMatch = pathname.match(NEWS_CATEGORY_PATTERN)
  if (newsCategoryMatch) {
    return prefetchNewsCategory(
      queryClient,
      newsCategoryMatch[1],
      pathname,
      search,
      origin,
      categoriesPromise,
    )
  }

  if (pathname === '/news') {
    return prefetchNewsList(queryClient, pathname, search, origin, categoriesPromise)
  }

  if (pathname === '/jobs') {
    return prefetchJobsList(queryClient, pathname, url.search, search, origin, categoriesPromise)
  }

  if (pathname === '/classifieds') {
    return prefetchClassifiedsList(
      queryClient,
      pathname,
      url.search,
      search,
      origin,
      categoriesPromise,
    )
  }

  if (pathname === '/businesses') {
    return prefetchBusinessesList(
      queryClient,
      pathname,
      url.search,
      search,
      origin,
      categoriesPromise,
    )
  }

  const publicStatic = await matchPublicStaticRoute(queryClient, pathname, origin, categoriesPromise)
  if (publicStatic) return publicStatic

  const landing = LANDING_PATTERN.exec(pathname)
  if (landing) {
    const section = landing[1] as 'jobs' | 'businesses'
    const [result] = await Promise.all([
      prefetchLanding(
        queryClient,
        section,
        decodeSegment(landing[2]),
        decodeSegment(landing[3]),
        search,
        origin,
      ),
      categoriesPromise,
    ])
    return result
  }

  const swedishSlug = swedishNewsSlug(pathname)
  if (swedishSlug) {
    return prefetchDetail(queryClient, 'news', swedishSlug, pathname, origin, 'sv', categoriesPromise)
  }

  const detail = DETAIL_PATTERN.exec(pathname)
  if (detail) {
    return prefetchDetail(
      queryClient,
      detail[1] as DetailKind,
      decodeSegment(detail[2]),
      pathname,
      origin,
      'fa',
      categoriesPromise,
    )
  }

  await categoriesPromise

  return {
    meta: genericMeta(
      'صفحه پیدا نشد',
      'این نشانی وجود ندارد یا جابه‌جا شده است؛ از جست‌وجو یا بخش‌های اصلی سایت استفاده کنید.',
    ),
    status: 404,
    canonicalPath: null,
    noindex: true,
    jsonLd: [],
  }
}
