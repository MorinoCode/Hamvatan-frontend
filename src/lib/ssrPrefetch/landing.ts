import type { QueryClient } from '@tanstack/react-query'
import { ROUTES } from '@/config/routes'
import { BUSINESS_CATEGORIES, CITIES, JOB_CATEGORIES, findLabel } from '@/constants/categories'
import { businessKeys } from '@/hooks/useBusinesses'
import { jobKeys } from '@/hooks/useJobs'
import { landingCrumbs } from '@/lib/detailCrumbs'
import { landingHead } from '@/lib/landingCopy'
import { absoluteUrl, breadcrumbNode, type ItemListEntry } from '@/lib/structuredData'
import { fetchBusinesses } from '@/services/businessesService'
import { fetchJobs } from '@/services/jobsService'
import type { Business, CursorPage, Job } from '@/types'
import {
  genericMeta,
  landingQuery,
  listJsonLd,
  prefetch,
  prefetchAds,
  type SsrResult,
} from './shared'

export async function prefetchLanding(
  queryClient: QueryClient,
  kind: 'jobs' | 'businesses',
  city: string,
  category: string,
  search: URLSearchParams,
  origin: string,
): Promise<SsrResult> {
  const isKnownCity = CITIES.some((entry) => entry.slug === city)
  const categories = kind === 'jobs' ? JOB_CATEGORIES : BUSINESS_CATEGORIES
  const isKnownCategory = categories.some((entry) => entry.slug === category)
  if (!isKnownCity || !isKnownCategory) {
    return {
      meta: genericMeta(
        'صفحه پیدا نشد',
        'این شهر یا دسته‌بندی وجود ندارد؛ فهرست کامل آگهی‌ها را ببینید.',
      ),
      status: 404,
      canonicalPath: null,
      noindex: true,
      jsonLd: [],
    }
  }

  const params = landingQuery(search, city, category)
  if (kind === 'jobs') {
    await Promise.all([
      prefetch(queryClient, jobKeys.list(params), () => fetchJobs(params)),
      prefetchAds(queryClient),
    ])
  } else {
    await Promise.all([
      prefetch(queryClient, businessKeys.list(params), () => fetchBusinesses(params)),
      prefetchAds(queryClient),
    ])
  }

  const jobsPage =
    kind === 'jobs' ? queryClient.getQueryData<CursorPage<Job>>(jobKeys.list(params)) : undefined
  const businessPage =
    kind === 'businesses'
      ? queryClient.getQueryData<CursorPage<Business>>(businessKeys.list(params))
      : undefined
  const data = jobsPage ?? businessPage

  const cityLabel = findLabel(CITIES, city, city)
  const categoryLabel = findLabel(categories, category, category)
  const total = data?.total ?? (data ? data.items.length : undefined)
  const head = landingHead({ kind, cityLabel, categoryLabel, total })
  const path = `/${kind}/${encodeURIComponent(city)}/${encodeURIComponent(category)}`

  if (data && total === 0) {
    return {
      meta: { title: head.title, description: head.description, type: 'website' },
      jsonLd: [],
      status: 404,
      canonicalPath: null,
      noindex: true,
    }
  }

  const entries: ItemListEntry[] = jobsPage
    ? jobsPage.items.map((job) => ({
        url: absoluteUrl(origin, ROUTES.jobDetail(job.slug)),
        name: job.title,
      }))
    : (businessPage?.items ?? []).map((business) => ({
        url: absoluteUrl(origin, ROUTES.businessDetail(business.slug)),
        name: business.name,
      }))

  return {
    meta: { title: head.title, description: head.description, type: 'website' },
    jsonLd: [
      ...listJsonLd(origin, path, head.title, entries),
      breadcrumbNode(landingCrumbs(kind, path, cityLabel, categoryLabel), origin),
    ],
    canonicalPath: path,
  }
}
