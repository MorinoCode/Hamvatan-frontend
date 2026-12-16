import { useLocation, useSearchParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import BusinessCard from '@/components/BusinessCard/BusinessCard'
import EmptyState from '@/components/EmptyState/EmptyState'
import FilterDropdown from '@/components/FilterDropdown/FilterDropdown'
import ListSearch from '@/components/ListSearch/ListSearch'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import { PLACEMENT } from '@/constants/adPlacements'
import { findLabel } from '@/constants/categories'
import { useBusinessesList, useBusinessCategories, businessKeys, type TaxonomyData } from '@/hooks/useBusinesses'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { listHead } from '@/lib/sectionCopy'
import { fetchBusinesses } from '@/services/businessesService'
import type { ListQuery } from '@/types'
import './BusinessesPage.css'

export default function BusinessesPage() {
  useDocumentTitle('کسب‌وکارهای ایرانی سوئد')

  const paging = useListUrlState()
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const activeCategory = searchParams.get('category') ?? ''
  const categories = useBusinessCategories()
  const categoriesData = (categories.data as TaxonomyData | undefined) ?? { categories: [], locations: [] }
  usePageHead({
    ...listHead(
      'businesses',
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
  const businesses = useBusinessesList(params)
  const items = businesses.data?.items ?? []
  const { isError, error, refetch } = businesses

  // صفحهٔ بعدی در پس‌زمینه در کش آماده می‌شود؛ کلیک «بعدی» از همان کش فوری باز
  // می‌شود. تا رسیدن دادهٔ صفحهٔ جاری، prefetch فرستاده نمی‌شود.
  useNextPagePrefetch(
    businesses.data?.nextCursor,
    (cursor) => ({
      queryKey: businessKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchBusinesses({ ...params, cursor }, { signal }),
    }),
    !businesses.isPlaceholderData,
  )

  const selectCategory = (slug: string) => paging.setFilter('category', slug)

  return (
    <div className="container page businesses-page">
      <AdSlot placement={PLACEMENT.BUSINESSES_TOP} priority />

      <header className="page-header businesses-page__header">
        <h1 className="page-title">کسب‌وکارهای ایرانی سوئد</h1>
        <p className="page-description">
          معرفی کسب‌وکارها و خدمات ایرانیان در سوئد؛ هر پروفایل با معرفی کامل و
          نشانی وب‌سایت، برای آشنایی و ارتباط مستقیم.
        </p>
      </header>

      <ListSearch
        value={activeSearch}
        onSearch={(value) => paging.setFilter('q', value)}
        placeholder="جست‌وجو در کسب‌وکارها"
      >
        {/* دسته‌ها در منوی کشویی مشترک، کنار دکمهٔ جست‌وجو (مثل کاریابی و آگهی‌ها) */}
        <FilterDropdown
          label="دسته‌های کسب‌وکار"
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

      {businesses.isPending && (
        <ListSkeleton variant="business" label="در حال دریافت کسب‌وکارها…" />
      )}

      {isError && (
        <ListErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={businesses.isPlaceholderData}
          onRetry={() => refetch()}
          title="خطا در بارگذاری کسب‌وکارها"
          description="نمی‌توانم کسب‌وکارها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      )}

      {!businesses.isPending && !isError && !items.length && (
        <EmptyState
          title={
            activeSearch ? 'کسب‌وکاری با این عبارت پیدا نشد' : 'کسب‌وکاری در این دسته نیست'
          }
          description={
            activeSearch
              ? 'عبارت دیگری را امتحان کنید یا فیلتر دسته را بردارید.'
              : 'دسته دیگری را انتخاب کنید یا کمی بعد سر بزنید.'
          }
        />
      )}

      {Boolean(items.length) && (
        <div
          id="businesses-results"
          tabIndex={-1}
          className={`card-grid${businesses.isPlaceholderData ? ' is-refreshing' : ''}`}
          aria-busy={businesses.isPlaceholderData}
        >
          {items.map((business) => (
            <BusinessCard key={business.id} business={business} highlight={activeSearch} />
          ))}
        </div>
      )}

      <Pagination
        page={paging.page}
        busy={businesses.isPlaceholderData}
        resultsId="businesses-results"
        hasMore={Boolean(businesses.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={businesses.data?.nextCursor ?? null}
        pageSize={paging.limit}

        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />

      {/* بنر پایین صفحه، بعد از صفحه‌بندی؛ جایگاه مستقل از بنر بالای فهرست. */}
      <AdSlot placement={PLACEMENT.BUSINESSES_BOTTOM} />
    </div>
  )
}
