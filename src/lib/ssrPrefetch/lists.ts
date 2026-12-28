import type { QueryClient } from '@tanstack/react-query'
import { ROUTES } from '@/config/routes'
import {
  BUSINESS_CATEGORIES,
  CLASSIFIED_CATEGORIES,
  JOB_CATEGORIES,
  NEWS_CATEGORIES,
  findLabel,
} from '@/constants/categories'
import { businessKeys } from '@/hooks/useBusinesses'
import { classifiedKeys } from '@/hooks/useClassifieds'
import { jobKeys } from '@/hooks/useJobs'
import { newsKeys } from '@/hooks/useNews'
import { canonicalPath } from '@/lib/pageHead'
import { homeHead, listHead } from '@/lib/sectionCopy'
import { absoluteUrl, organizationNode, websiteNode } from '@/lib/structuredData'
import { fetchBusinesses } from '@/services/businessesService'
import { fetchClassifieds } from '@/services/classifiedsService'
import { fetchJobs } from '@/services/jobsService'
import { fetchNews } from '@/services/newsService'
import type { Business, Classified, CursorPage, Job, ListQuery, NewsItem } from '@/types'
import {
  cachedNewsCategories,
  decodeSegment,
  genericMeta,
  listJsonLd,
  listQuery,
  newsEntries,
  prefetch,
  prefetchAds,
  prefetchNewsCategories,
  type SsrResult,
} from './shared'

export { prefetchLanding } from './landing'

export async function prefetchHome(queryClient: QueryClient, origin: string): Promise<SsrResult> {
  await Promise.all([
    prefetchNewsCategories(queryClient),
    prefetch(queryClient, newsKeys.list({ limit: 5 }), () => fetchNews({ limit: 5 })),
    prefetch(queryClient, jobKeys.list({ limit: 3 }), () => fetchJobs({ limit: 3 })),
    prefetch(queryClient, classifiedKeys.list({ limit: 3 }), () => fetchClassifieds({ limit: 3 })),
    prefetch(queryClient, businessKeys.list({ limit: 4 }), () => fetchBusinesses({ limit: 4 })),
    prefetchAds(queryClient),
  ])
  const head = homeHead()
  return {
    meta: {
      ...genericMeta(head.title, head.description),
      preloadImage: {
        href: '/hero-poster.webp',
        srcSet: '/hero-poster-640.webp 640w, /hero-poster.webp 960w',
        sizes: '(max-width: 700px) 100vw, 960px',
        type: 'image/webp',
      },
    },
    jsonLd: [websiteNode(origin), organizationNode(origin)],
  }
}

export async function prefetchNewsCategory(
  queryClient: QueryClient,
  rawSlug: string,
  pathname: string,
  search: URLSearchParams,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  await categoriesPromise
  const slug = decodeSegment(rawSlug)
  const category = cachedNewsCategories(queryClient).find((entry) => entry.slug === slug)
  if (!category) {
    return {
      meta: genericMeta(
        'این دستهٔ خبر پیدا نشد',
        'دستهٔ درخواستی وجود ندارد؛ فهرست کامل اخبار را ببینید.',
      ),
      status: 404,
      canonicalPath: null,
      noindex: true,
      jsonLd: [],
    }
  }
  const params: ListQuery = { ...listQuery(search), category: category.slug }
  await Promise.all([
    prefetch(queryClient, newsKeys.list(params), () => fetchNews(params)),
    prefetchAds(queryClient),
  ])
  const head = listHead('news', category.name)
  const categoryNews = queryClient.getQueryData<CursorPage<NewsItem>>(newsKeys.list(params))
  return {
    meta: genericMeta(head.title, head.description),
    jsonLd: listJsonLd(origin, pathname, head.title, newsEntries(origin, categoryNews)),
    canonicalPath: pathname,
  }
}

export async function prefetchNewsList(
  queryClient: QueryClient,
  pathname: string,
  search: URLSearchParams,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  const legacyCategory = (search.get('category') ?? '').trim()
  if (legacyCategory) {
    await categoriesPromise
    const known = cachedNewsCategories(queryClient).some((entry) => entry.slug === legacyCategory)
    const rest = new URLSearchParams(search)
    rest.delete('category')
    rest.delete('cursor')
    rest.delete('trail')
    rest.delete('page')
    const query = rest.toString()
    const target = known ? ROUTES.news(legacyCategory) : ROUTES.news()
    const head = listHead('news', known ? findLabel(NEWS_CATEGORIES, legacyCategory) : null)
    return {
      meta: genericMeta(head.title, head.description),
      jsonLd: [],
      redirect: query ? `${target}?${query}` : target,
      redirectStatus: 301,
      canonicalPath: target,
    }
  }

  const params = listQuery(search)
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, newsKeys.list(params), () => fetchNews(params)),
    prefetchAds(queryClient),
  ])
  const head = listHead('news', null)
  const news = queryClient.getQueryData<CursorPage<NewsItem>>(newsKeys.list(params))
  return {
    meta: genericMeta(head.title, head.description),
    jsonLd: listJsonLd(origin, pathname, head.title, newsEntries(origin, news)),
  }
}

export async function prefetchJobsList(
  queryClient: QueryClient,
  pathname: string,
  urlSearch: string,
  search: URLSearchParams,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  const city = (search.get('city') ?? '').trim() || undefined
  const employmentType = (search.get('employmentType') ?? '').trim() || undefined
  const remote = search.get('remote') === '1' ? true : undefined
  const params: ListQuery = {
    ...listQuery(search),
    ...(city ? { city } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(remote ? { remote } : {}),
  }
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, jobKeys.list(params), () => fetchJobs(params)),
    prefetchAds(queryClient),
  ])
  const head = listHead(
    'jobs',
    (params.category ? findLabel(JOB_CATEGORIES, params.category) : '') || null,
  )
  const jobs = queryClient.getQueryData<CursorPage<Job>>(jobKeys.list(params))
  return {
    meta: genericMeta(head.title, head.description),
    jsonLd: listJsonLd(
      origin,
      canonicalPath(`${pathname}${urlSearch}`),
      head.title,
      (jobs?.items ?? []).map((job) => ({
        url: absoluteUrl(origin, ROUTES.jobDetail(job.slug)),
        name: job.title,
      })),
    ),
  }
}

export async function prefetchClassifiedsList(
  queryClient: QueryClient,
  pathname: string,
  urlSearch: string,
  search: URLSearchParams,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  const city = (search.get('city') ?? '').trim() || undefined
  const priceType = (search.get('priceType') ?? '').trim() || undefined
  const rawSort = (search.get('sort') ?? '').trim()
  const sort = rawSort === 'price_asc' || rawSort === 'price_desc' ? rawSort : undefined
  const params: ListQuery = {
    ...listQuery(search),
    ...(city ? { city } : {}),
    ...(priceType ? { priceType } : {}),
    ...(sort ? { sort } : {}),
  }
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, classifiedKeys.list(params), () => fetchClassifieds(params)),
    prefetchAds(queryClient),
  ])
  const head = listHead(
    'classifieds',
    (params.category ? findLabel(CLASSIFIED_CATEGORIES, params.category) : '') || null,
  )
  const classifieds = queryClient.getQueryData<CursorPage<Classified>>(classifiedKeys.list(params))
  return {
    meta: genericMeta(head.title, head.description),
    jsonLd: listJsonLd(
      origin,
      canonicalPath(`${pathname}${urlSearch}`),
      head.title,
      (classifieds?.items ?? []).map((ad) => ({
        url: absoluteUrl(origin, ROUTES.classifiedDetail(ad.slug)),
        name: ad.title,
      })),
    ),
  }
}

export async function prefetchBusinessesList(
  queryClient: QueryClient,
  pathname: string,
  urlSearch: string,
  search: URLSearchParams,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  const city = (search.get('city') ?? '').trim() || undefined
  const params = { ...listQuery(search), ...(city ? { city } : {}) }
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, businessKeys.list(params), () => fetchBusinesses(params)),
    prefetchAds(queryClient),
  ])
  const head = listHead(
    'businesses',
    (params.category ? findLabel(BUSINESS_CATEGORIES, params.category) : '') || null,
  )
  const businesses = queryClient.getQueryData<CursorPage<Business>>(businessKeys.list(params))
  return {
    meta: genericMeta(head.title, head.description),
    jsonLd: listJsonLd(
      origin,
      canonicalPath(`${pathname}${urlSearch}`),
      head.title,
      (businesses?.items ?? []).map((business) => ({
        url: absoluteUrl(origin, ROUTES.businessDetail(business.slug)),
        name: business.name,
      })),
    ),
  }
}
