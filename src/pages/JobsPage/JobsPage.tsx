import { useLocation, useSearchParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import EmptyState from '@/components/EmptyState/EmptyState'
import JobAdRequestForm from '@/components/JobAdRequestForm/JobAdRequestForm'
import JobCard from '@/components/JobCard/JobCard'
import FilterDropdown from '@/components/FilterDropdown/FilterDropdown'
import ListSearch from '@/components/ListSearch/ListSearch'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import SavedSearchAlert from '@/components/SavedSearchAlert/SavedSearchAlert'
import { PLACEMENT } from '@/constants/adPlacements'
import { findLabel } from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { jobKeys, useJobsList, useJobCategories, type TaxonomyData } from '@/hooks/useJobs'
import { listHead } from '@/lib/sectionCopy'
import { fetchJobs } from '@/services/jobsService'
import type { ListQuery } from '@/types'
import './JobsPage.css'

export default function JobsPage() {
  useDocumentTitle('آگهی‌های کاری در سوئد')

  const paging = useListUrlState()
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const activeCategory = searchParams.get('category') ?? ''
  const categories = useJobCategories()
  const categoriesData = (categories.data as TaxonomyData | undefined) ?? { categories: [], locations: [] }
  usePageHead({
    ...listHead(
      'jobs',
      activeCategory ? findLabel(categoriesData.categories, activeCategory, activeCategory) : null,
    ),
    path: pathname + search,
    type: 'website',
  })
  const activeSearch = (searchParams.get('q') ?? '').trim()
  const params: ListQuery = {
    category: activeCategory || undefined,
    limit: paging.limit,
    cursor: paging.cursor ?? undefined,
    q: activeSearch.length >= 2 ? activeSearch : undefined,
  }
  const jobs = useJobsList(params)
  const items = jobs.data?.items ?? []
  const { isError, error, refetch } = jobs

  // صفحهٔ بعدی در پس‌زمینه در کش آماده می‌شود؛ کلیک «بعدی» از همان کش فوری باز
  // می‌شود. تا رسیدن دادهٔ صفحهٔ جاری، prefetch فرستاده نمی‌شود.
  useNextPagePrefetch(
    jobs.data?.nextCursor,
    (cursor) => ({
      queryKey: jobKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchJobs({ ...params, cursor }, { signal }),
    }),
    !jobs.isPlaceholderData,
  )

  const selectCategory = (slug: string) => paging.setFilter('category', slug)

  return (
    <div className="container page">
      <AdSlot placement={PLACEMENT.JOBS_TOP} priority />

      <header className="page-header jobs-page__header">
        <div>
          <h1 className="page-title">آگهی‌های کاری</h1>
          <p className="page-description">
            فرصت‌های شغلی برای ایرانیان سوئد؛ از کارفرمایان فارسی‌زبان تا شرکت‌های سوئدی.
          </p>
        </div>
        <JobAdRequestForm />
      </header>

      <ListSearch
        value={activeSearch}
        onSearch={(value) => paging.setFilter('q', value)}
        placeholder="جست‌وجو در آگهی‌های کاری"
      >
        {/* دسته‌ها در منوی کشویی مشترک، کنار دکمهٔ جست‌وجو */}
        <FilterDropdown
          label="دسته‌های آگهی کاری"
          items={[
            { key: 'all', label: 'همه دسته‌ها', onSelect: () => selectCategory(''), active: !activeCategory },
            ...categoriesData.categories.map((category) => ({
              key: category.slug,
              label: category.label,
              onSelect: () => selectCategory(category.slug),
              active: activeCategory === category.slug,
            })),
          ]}
        />
      </ListSearch>

      <SavedSearchAlert
        kind="job"
        category={activeCategory}
        query={activeSearch.length >= 2 ? activeSearch : ''}
      />

      {jobs.isPending && <ListSkeleton variant="job" label="در حال دریافت آگهی‌ها…" />}

      {isError && (
        <ListErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={jobs.isPlaceholderData}
          onRetry={() => refetch()}
          title="خطا در بارگذاری آگهی‌های کاری"
          description="نمی‌توانم آگهی‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      )}

      {!jobs.isPending && !isError && !items.length && (
        <EmptyState
          title={activeSearch ? 'آگهی‌ای با این عبارت پیدا نشد' : 'آگهی کاری در این دسته نیست'}
          description={
            activeSearch
              ? 'عبارت دیگری را امتحان کنید یا فیلتر دسته را بردارید.'
              : 'دسته دیگری را انتخاب کنید.'
          }
        />
      )}

      {Boolean(items.length) && (
        <div
          id="jobs-results"
          tabIndex={-1}
          className={`card-grid${jobs.isPlaceholderData ? ' is-refreshing' : ''}`}
          aria-busy={jobs.isPlaceholderData}
        >
          {items.map((job) => (
            <JobCard key={job.id} job={job} highlight={activeSearch} />
          ))}
        </div>
      )}

      <Pagination
        page={paging.page}
        busy={jobs.isPlaceholderData}
        resultsId="jobs-results"
        hasMore={Boolean(jobs.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={jobs.data?.nextCursor ?? null}
        pageSize={paging.limit}
        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />

      {/* تنها جایگاه پایین صفحه، بعد از صفحه‌بندی. جایگاه «میان فهرست» این
          صفحه بازنشسته شد: دقیقاً زیر همین بنر رندر می‌شد و دو کادر تبلیغ
          پشت سر هم در پایین صفحه می‌ساخت. */}
      <AdSlot placement={PLACEMENT.JOBS_BOTTOM} />
    </div>
  )
}
