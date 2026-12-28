import { useLocation, useParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import CityLandingHeader from '@/components/CityLandingHeader/CityLandingHeader'
import EmptyState from '@/components/EmptyState/EmptyState'
import JobCard from '@/components/JobCard/JobCard'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import { PLACEMENT } from '@/constants/adPlacements'
import { findLabel } from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { jobKeys, useJobsList, useJobCategories } from '@/hooks/useJobs'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { landingHead } from '@/lib/landingCopy'
import { fetchJobs } from '@/services/jobsService'
import type { ListQuery } from '@/types'
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage'

/** صفحهٔ لندینگ «کار در شهر / دسته»؛ دادهٔ همان API فهرست با فیلتر city. */
export default function JobsCityPage() {
  const { city = '', category = '' } = useParams<{ city: string; category: string }>()
  const { data: taxonomy } = useJobCategories()
  const categories = taxonomy.categories
  const locations = taxonomy.locations

  // اعتبارسنجی شهر و دسته در برابر taxonomy
  const cityEntry = locations.find((c) => c.slug === city)
  const categoryEntry = categories.find((c) => c.slug === category)
  const invalid = Boolean((city && !cityEntry) || (category && !categoryEntry))

  const cityLabel = cityEntry?.label ?? findLabel(locations, city, city)
  const categoryLabel = categoryEntry?.label ?? findLabel(categories, category, category)

  const paging = useListUrlState()
  const params: ListQuery = {
    city: city || undefined,
    category: category || undefined,
    limit: paging.limit,
    cursor: paging.cursor ?? undefined,
    includeTotal: true,
  }
  const jobs = useJobsList(params, { enabled: !invalid })
  const items = jobs.data?.items ?? []
  // در گذر بین دو ترکیب، دادهٔ قبلی placeholder است و نباید در متن/شمارش بیاید.
  const settled = !jobs.isPlaceholderData
  const total = settled ? jobs.data?.total : undefined

  // canonical فقط مسیر ترکیب شهر×دسته است (مثل SSR، بدون `?cursor=`).
  // صفحهٔ بدون محتوا در سرور ۴۰۴ و بدون canonical است؛ کلاینت هم همان می‌کند.
  const { pathname } = useLocation()
  const head = landingHead({ kind: 'jobs', cityLabel, categoryLabel, total })
  // عنوان تب هم از همان منبع، وگرنه صفحهٔ ۴۰۴ در سرور «… — پیدا نشد» دارد.
  // در اسلاگ نامعتبر، مقدار صفحهٔ ۴۰۴ را نگه می‌داریم تا parent effect عنوان نامعتبر نشت ندهد.
  useDocumentTitle(invalid ? 'صفحه پیدا نشد' : head.title)
  usePageHead({
    title: invalid ? 'صفحه پیدا نشد' : head.title,
    description: invalid
      ? 'آدرس وجود ندارد یا جابه‌جا شده است.'
      : head.description,
    path: invalid || head.noindex ? null : pathname,
    type: 'website',
    noindex: invalid || head.noindex,
  })

  useNextPagePrefetch(
    jobs.data?.nextCursor,
    (cursor) => ({
      queryKey: jobKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchJobs({ ...params, cursor }, { signal }),
    }),
    settled && !invalid,
  )

  const { isError, error, refetch } = jobs
  const isEmptyLanding = !jobs.isPending && !isError && settled && total === 0

  // ترکیب نامعتبر یا خالی (`total === 0`) در SSR کد ۴۰۴ دارد؛ در SPA هم همان رفتار.
  if (invalid || isEmptyLanding) {
    return <NotFoundPage />
  }

  return (
    <div className="container page city-landing">
      <AdSlot placement={PLACEMENT.JOBS_TOP} priority />

      <CityLandingHeader
        kind="jobs"
        citySlug={city}
        categorySlug={category}
        total={total}
        sample={settled ? items[0]?.company : undefined}
      />

      {jobs.isPending && <ListSkeleton variant="job" label="در حال دریافت آگهی‌ها…" />}

      {isError && (
        <ListErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={jobs.isPlaceholderData}
          onRetry={() => refetch()}
          title="خطا در بارگذاری آگهی‌ها"
          description="نمی‌توانم آگهی‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      )}

      {!jobs.isPending && !isError && !items.length && (
        <EmptyState
          title="آگهی فعالی در این شهر و دسته نیست"
          description="ترکیب شهر یا دستهٔ دیگری را از لینک‌های بالای صفحه انتخاب کنید."
        />
      )}

      {Boolean(items.length) && (
        <div
          id="city-jobs-results"
          tabIndex={-1}
          className={`card-grid city-landing__grid${jobs.isPlaceholderData ? ' is-refreshing' : ''}`}
          aria-busy={jobs.isPlaceholderData}
        >
          {items.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      )}

      <Pagination
        page={paging.page}
        busy={jobs.isPlaceholderData}
        resultsId="city-jobs-results"
        hasMore={Boolean(jobs.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={jobs.data?.nextCursor ?? null}
        pageSize={paging.limit}

        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />
    </div>
  )
}
