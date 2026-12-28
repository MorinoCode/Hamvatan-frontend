import type { QueryClient } from '@tanstack/react-query'
import { ROUTES } from '@/config/routes'
import { CITIES, findLabel } from '@/constants/categories'
import { classifiedKeys } from '@/hooks/useClassifieds'
import { jobKeys } from '@/hooks/useJobs'
import { detailCrumbs } from '@/lib/detailCrumbs'
import { expiredListingDetails } from '@/lib/listingExpiry'
import { summarizeDescription } from '@/lib/pageHead'
import { coverPreload } from '@/lib/responsiveImage'
import { breadcrumbNode, jobPostingNode, productOfferNode } from '@/lib/structuredData'
import { fetchClassifiedItem, fetchSimilarClassifieds } from '@/services/classifiedsService'
import { fetchJobItem, fetchSimilarJobs } from '@/services/jobsService'
import type { Classified, Job } from '@/types'
import {
  DEFAULT_DESCRIPTION,
  NUMERIC_ID_PATTERN,
  genericMeta,
  isApiNotFound,
  missingDetailResult,
  prefetch,
  prefetchAds,
  type SsrResult,
} from './shared'

export async function prefetchJobDetail(
  queryClient: QueryClient,
  slug: string,
  pathname: string,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, jobKeys.item(slug), () => fetchJobItem(slug)),
    prefetch(queryClient, jobKeys.similar(slug), () => fetchSimilarJobs(slug)),
    prefetchAds(queryClient),
  ])
  const expired = expiredListingDetails(queryClient.getQueryState(jobKeys.item(slug))?.error)
  if (expired) {
    queryClient.setQueryData(jobKeys.expired(slug), {
      details: expired,
      similar: queryClient.getQueryData<Job[]>(jobKeys.similar(slug)) ?? [],
    })
    return {
      meta: {
        title: `${expired.title} — آگهی منقضی شده`,
        description: 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.',
        type: 'website',
      },
      jsonLd: [],
      status: 410,
      canonicalPath: null,
    }
  }

  const job = queryClient.getQueryData<Job>(jobKeys.item(slug))
  if (!job) {
    const notFound = isApiNotFound(queryClient.getQueryState(jobKeys.item(slug))?.error)
    return notFound ? missingDetailResult('آگهی کاری') : { meta: genericMeta('آگهی کاری'), jsonLd: [] }
  }
  if (NUMERIC_ID_PATTERN.test(slug) && job.slug && job.slug !== slug) {
    return {
      meta: genericMeta(`${job.title} — ${job.company}`),
      jsonLd: [],
      canonicalPath: null,
      redirect: ROUTES.jobDetail(job.slug),
      redirectStatus: 301,
    }
  }
  return {
    meta: {
      title: `${job.title} — ${job.company}`,
      description: summarizeDescription(job.description) || DEFAULT_DESCRIPTION,
      type: 'article',
      ...(job.companyLogoUrl ? { image: job.companyLogoUrl } : {}),
    },
    jsonLd: [
      breadcrumbNode(detailCrumbs('jobs', pathname, job.title), origin),
      jobPostingNode(
        job,
        { origin, url: pathname },
        findLabel(CITIES, job.city?.toLowerCase(), job.city ?? ''),
      ),
    ],
  }
}

export async function prefetchClassifiedDetail(
  queryClient: QueryClient,
  slug: string,
  pathname: string,
  origin: string,
  categoriesPromise: Promise<unknown>,
): Promise<SsrResult> {
  await Promise.all([
    categoriesPromise,
    prefetch(queryClient, classifiedKeys.item(slug), () => fetchClassifiedItem(slug)),
    prefetch(queryClient, classifiedKeys.similar(slug), () => fetchSimilarClassifieds(slug)),
    prefetchAds(queryClient),
  ])
  const expired = expiredListingDetails(queryClient.getQueryState(classifiedKeys.item(slug))?.error)
  if (expired) {
    queryClient.setQueryData(classifiedKeys.expired(slug), {
      details: expired,
      similar: queryClient.getQueryData<Classified[]>(classifiedKeys.similar(slug)) ?? [],
    })
    return {
      meta: {
        title: `${expired.title} — آگهی منقضی شده`,
        description: 'این آگهی دیگر فعال نیست. آگهی‌های تازه و مشابه همان دسته را ببینید.',
        type: 'website',
      },
      jsonLd: [],
      status: 410,
      canonicalPath: null,
    }
  }

  const item = queryClient.getQueryData<Classified>(classifiedKeys.item(slug))
  if (!item) {
    const notFound = isApiNotFound(queryClient.getQueryState(classifiedKeys.item(slug))?.error)
    return notFound
      ? missingDetailResult('آگهی متفرقه')
      : { meta: genericMeta('آگهی متفرقه'), jsonLd: [] }
  }
  if (NUMERIC_ID_PATTERN.test(slug) && item.slug && item.slug !== slug) {
    return {
      meta: genericMeta(item.title),
      jsonLd: [],
      canonicalPath: null,
      redirect: ROUTES.classifiedDetail(item.slug),
      redirectStatus: 301,
    }
  }
  const classifiedImage = item.image?.url ?? item.imageUrl
  const cityLabel = findLabel(CITIES, item.city?.toLowerCase(), item.city ?? '')
  return {
    meta: {
      title: item.title,
      description: summarizeDescription(item.description) || DEFAULT_DESCRIPTION,
      type: 'article',
      ...(classifiedImage
        ? { image: classifiedImage, preloadImage: coverPreload(classifiedImage) }
        : {}),
    },
    jsonLd: [
      breadcrumbNode(detailCrumbs('classifieds', pathname, item.title), origin),
      productOfferNode(item, { origin, url: pathname }, cityLabel || undefined),
    ],
  }
}
