import { useQuery } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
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
import { ROUTES } from '@/config/routes'
import { PLACEMENT } from '@/constants/adPlacements'
import { CITIES, JOB_CATEGORIES, findLabel } from '@/constants/categories'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { jobKeys, useJobsList, useJobCategories, type TaxonomyData } from '@/hooks/useJobs'
import { listHead } from '@/lib/sectionCopy'
import { hiddenEntryKey, useHiddenContent } from '@/lib/hiddenContent'
import { apiClient } from '@/services/apiClient'
import { fetchJobs } from '@/services/jobsService'
import { useUiStore } from '@/store/uiStore'
import type { ListQuery } from '@/types'
import './JobsPage.css'

const MAX_HUB_LINKS = 12

const JOB_TYPE_FILTERS = [
  { slug: 'full-time', label: 'تمام‌وقت' },
  { slug: 'part-time', label: 'پاره‌وقت' },
  { slug: 'remote', label: 'دورکاری' },
  { slug: 'internship', label: 'کارآموزی' },
  { slug: 'temporary', label: 'موقت' },
] as const

export default function JobsPage() {
  const paging = useListUrlState()
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const activeCategory = searchParams.get('category') ?? ''
  const activeCity = searchParams.get('city') ?? ''
  const activeEmploymentType = searchParams.get('employmentType') ?? ''
  const remoteOnly = searchParams.get('remote') === '1'
  const categories = useJobCategories()
  const openPushModal = useUiStore((s) => s.openPushModal)
  const categoriesData: TaxonomyData = categories.data
  const categoryLabel = activeCategory
    ? findLabel(categoriesData.categories, activeCategory)
    : ''
  const head = listHead('jobs', categoryLabel || null)

  useDocumentTitle(head.title)
  usePageHead({
    ...head,
    path: pathname + search,
    type: 'website',
  })
  const activeSearch = (searchParams.get('q') ?? '').trim()
  const params: ListQuery = {
    category: activeCategory || undefined,
    city: activeCity || undefined,
    employmentType: activeEmploymentType || undefined,
    remote: remoteOnly || undefined,
    limit: paging.limit,
    cursor: paging.cursor ?? undefined,
    q: activeSearch.length >= 2 ? activeSearch : undefined,
  }
  const jobs = useJobsList(params)
  const hiddenEntries = useHiddenContent()
  const hiddenKeys = new Set(hiddenEntries.map((entry) => entry.key))
  const items = (jobs.data?.items ?? []).filter((job) => !hiddenKeys.has(hiddenEntryKey('job', job.id)))
  const { isError, error, refetch } = jobs

  const cityHubsQuery = useQuery({
    queryKey: ['sitemap', 'job-cities'],
    queryFn: ({ signal }) =>
      apiClient.get<{ items: Array<{ slug: string }> }>('/sitemap/job-cities', { signal }),
    staleTime: 10 * 60 * 1000,
    retry: false,
  })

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

  const filterHref = (key: 'category' | 'city' | 'employmentType' | 'remote', slug: string) => {
    const rest = new URLSearchParams(search)
    if (slug) rest.set(key, slug)
    else rest.delete(key)
    rest.delete('cursor')
    rest.delete('trail')
    rest.delete('page')
    const query = rest.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  const cityPool = categoriesData.locations.length ? categoriesData.locations : CITIES
  const categoryPool = categoriesData.categories.length
    ? categoriesData.categories
    : JOB_CATEGORIES
  const sitemapPairs = (cityHubsQuery.data?.items ?? [])
    .map((entry) => {
      const [citySlug = '', categorySlug = ''] = entry.slug.split('/')
      const city = cityPool.find((c) => c.slug === citySlug)
      const cat = categoryPool.find((c) => c.slug === categorySlug)
      return city && cat ? { citySlug: city.slug, cityLabel: city.label, categorySlug: cat.slug, categoryLabel: cat.label } : null
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))

  const matchingSitemap = activeCategory
    ? sitemapPairs.filter((entry) => entry.categorySlug === activeCategory)
    : sitemapPairs
  const hubLinks = (
    matchingSitemap.length
      ? matchingSitemap
      : cityPool.slice(0, 4).flatMap((city) => {
          const cats = activeCategory
            ? categoryPool.filter((c) => c.slug === activeCategory)
            : categoryPool.slice(0, 3)
          return cats.map((cat) => ({
            citySlug: city.slug,
            cityLabel: city.label,
            categorySlug: cat.slug,
            categoryLabel: cat.label,
          }))
        })
  ).slice(0, MAX_HUB_LINKS)

  return (
    <div className="container page">
      <AdSlot placement={PLACEMENT.JOBS_TOP} priority />

      <header className="page-header jobs-page__header">
        <div>
          <h1 className="page-title">{head.title}</h1>
          <p className="page-description">{head.description}</p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm push-trigger-btn"
            aria-label="دریافت نوتیفیکیشن"
            title="دریافت نوتیفیکیشن"
            onClick={() =>
              openPushModal({
                channel: 'job',
                category: activeCategory || undefined,
              })
            }
          >
            <Bell size={18} className="push-trigger-btn__icon" aria-hidden="true" />
            <span className="push-trigger-btn__label">دریافت نوتیفیکیشن</span>
          </button>
          <JobAdRequestForm />
        </div>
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
            { key: 'all', label: 'همه دسته‌ها', to: filterHref('category', ''), active: !activeCategory },
            ...categoriesData.categories.map((category) => ({
              key: category.slug,
              label: category.label,
              to: filterHref('category', category.slug),
              active: activeCategory === category.slug,
            })),
          ]}
        />
        <FilterDropdown
          label="شهرهای آگهی کاری"
          items={[
            { key: 'all', label: 'همه شهرها', to: filterHref('city', ''), active: !activeCity },
            ...categoriesData.locations.map((city) => ({
              key: city.slug,
              label: city.label,
              to: filterHref('city', city.slug),
              active: activeCity === city.slug,
            })),
          ]}
        />
        <FilterDropdown
          label="نوع همکاری"
          items={[
            { key: 'all', label: 'همه انواع همکاری', to: filterHref('employmentType', ''), active: !activeEmploymentType },
            ...JOB_TYPE_FILTERS.map((item) => ({
              key: item.slug,
              label: item.label,
              to: filterHref('employmentType', item.slug),
              active: activeEmploymentType === item.slug,
            })),
          ]}
        />
        <Link
          className={`btn btn--sm ${remoteOnly ? 'btn--primary' : 'btn--ghost'}`}
          to={filterHref('remote', remoteOnly ? '' : '1')}
          aria-pressed={remoteOnly}
        >
          فقط دورکاری
        </Link>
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
        <>
          <h2 className="sr-only">فهرست آگهی‌های کاری</h2>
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
        </>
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

      {hubLinks.length > 0 && (
        <nav className="city-hub-strip" aria-label="شهرها و دسته‌های فعال کاریابی">
          <h2 className="city-hub-strip__title">شهرها و دسته‌های فعال</h2>
          <ul className="city-hub-strip__list">
            {hubLinks.map((hub) => (
              <li key={`${hub.citySlug}/${hub.categorySlug}`}>
                <Link
                  className="city-hub-strip__link"
                  to={ROUTES.jobCity(hub.citySlug, hub.categorySlug)}
                >
                  {hub.categoryLabel} در {hub.cityLabel}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* تنها جایگاه پایین صفحه، بعد از صفحه‌بندی. جایگاه «میان فهرست» این
          صفحه بازنشسته شد: دقیقاً زیر همین بنر رندر می‌شد و دو کادر تبلیغ
          پشت سر هم در پایین صفحه می‌ساخت. */}
      <AdSlot placement={PLACEMENT.JOBS_BOTTOM} />
    </div>
  )
}
