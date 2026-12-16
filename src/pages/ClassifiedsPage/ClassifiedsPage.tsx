import { Fragment } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import AdSlot from '@/components/AdSlot/AdSlot'
import ClassifiedAdRequestForm from '@/components/ClassifiedAdRequestForm/ClassifiedAdRequestForm'
import ClassifiedCard from '@/components/ClassifiedCard/ClassifiedCard'
import EmptyState from '@/components/EmptyState/EmptyState'
import FilterDropdown from '@/components/FilterDropdown/FilterDropdown'
import ListSearch from '@/components/ListSearch/ListSearch'
import Pagination from '@/components/Pagination/Pagination'
import ListErrorBoundary from '@/components/ListErrorBoundary/ListErrorBoundary'
import ListSkeleton from '@/components/ListSkeleton/ListSkeleton'
import SavedSearchAlert from '@/components/SavedSearchAlert/SavedSearchAlert'
import { PLACEMENT } from '@/constants/adPlacements'
import { findLabel } from '@/constants/categories'
import { useClassifiedsList, useClassifiedCategories, classifiedKeys, type TaxonomyData } from '@/hooks/useClassifieds'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePageHead } from '@/hooks/usePageHead'
import { useListUrlState } from '@/hooks/useListUrlState'
import { useNextPagePrefetch } from '@/hooks/useNextPagePrefetch'
import { listHead } from '@/lib/sectionCopy'
import { fetchClassifieds } from '@/services/classifiedsService'
import type { ListQuery } from '@/types'
import './ClassifiedsPage.css'

export default function ClassifiedsPage() {
  useDocumentTitle('آگهی‌های متفرقه')

  const paging = useListUrlState()
  const { pathname, search } = useLocation()
  const [searchParams] = useSearchParams()
  const activeCategory = searchParams.get('category') ?? ''
  const categories = useClassifiedCategories()
  const categoriesData: TaxonomyData = Array.isArray(categories.data)
    ? {
        categories: categories.data.map((c: { slug: string; label?: string; name_fa?: string }) => ({
          slug: c.slug,
          label: c.label ?? c.name_fa ?? c.slug,
        })),
        locations: [],
      }
    : ((categories.data as TaxonomyData | undefined) ?? { categories: [], locations: [] })
  usePageHead({
    ...listHead(
      'classifieds',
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
  const classifieds = useClassifiedsList(params)
  const items = classifieds.data?.items ?? []
  const { isError, error, refetch } = classifieds

  // صفحهٔ بعدی در پس‌زمینه در کش آماده می‌شود؛ کلیک «بعدی» از همان کش فوری باز
  // می‌شود. تا رسیدن دادهٔ صفحهٔ جاری، prefetch فرستاده نمی‌شود.
  useNextPagePrefetch(
    classifieds.data?.nextCursor,
    (cursor) => ({
      queryKey: classifiedKeys.list({ ...params, cursor }),
      queryFn: ({ signal }) => fetchClassifieds({ ...params, cursor }, { signal }),
    }),
    !classifieds.isPlaceholderData,
  )

  const selectCategory = (slug: string) => paging.setFilter('category', slug)

  return (
    <div className="container page">
      <AdSlot placement={PLACEMENT.CLASSIFIEDS_TOP} priority />

      <header className="page-header classifieds-page__header">
        <div>
          <h1 className="page-title">آگهی‌های متفرقه</h1>
          <p className="page-description">
            خانه، وسایل، خدمات و هر چیزی که جامعه ایرانی سوئد به آن نیاز دارد.
          </p>
        </div>
        <ClassifiedAdRequestForm />
      </header>

      <ListSearch
        value={activeSearch}
        onSearch={(value) => paging.setFilter('q', value)}
        placeholder="جست‌وجو در آگهی‌های متفرقه"
      >
        {/* دسته‌ها در منوی کشویی مشترک، کنار دکمهٔ جست‌وجو (مثل اخبار و کار) */}
        <FilterDropdown
          label="دسته‌های آگهی متفرقه"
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
        kind="classified"
        category={activeCategory}
        query={activeSearch.length >= 2 ? activeSearch : ''}
      />

      {classifieds.isPending && (
        <ListSkeleton variant="classified" label="در حال دریافت آگهی‌ها…" />
      )}

      {isError && (
        <ListErrorBoundary
          error={error}
          isError={isError}
          isPlaceholderData={classifieds.isPlaceholderData}
          onRetry={() => refetch()}
          title="خطا در بارگذاری آگهی‌های متفرقه"
          description="نمی‌توانم آگهی‌ها را بارگذاری کنم. لطفاً دوباره تلاش کنید."
        />
      )}

      {!classifieds.isPending && !isError && !items.length && (
        <EmptyState
          title={
            activeSearch ? 'آگهی‌ای با این عبارت پیدا نشد' : 'آگهی‌ای در این دسته نیست'
          }
          description={
            activeSearch
              ? 'عبارت دیگری را امتحان کنید یا فیلتر دسته را بردارید.'
              : 'دسته دیگری را انتخاب کنید.'
          }
        />
      )}

      {Boolean(items.length) && (
        <div
          id="classifieds-results"
          tabIndex={-1}
          className={`card-grid${classifieds.isPlaceholderData ? ' is-refreshing' : ''}`}
          aria-busy={classifieds.isPlaceholderData}
        >
          {items.map((item, index) => (
            <Fragment key={item.id}>
              <ClassifiedCard item={item} highlight={activeSearch} />
              {/* کارت میان فهرست، سر جای خودش: داخل شبکه و بعد از کارت پنجم؛
                  بعد از صفحه‌بندی یا کنار بنر پایین رندر نمی‌شود. */}
              {index === 4 && items.length > 5 && (
                <AdSlot placement={PLACEMENT.CLASSIFIEDS_INFEED} className="ad-slot--infeed" />
              )}
            </Fragment>
          ))}
        </div>
      )}

      <Pagination
        page={paging.page}
        busy={classifieds.isPlaceholderData}
        resultsId="classifieds-results"
        hasMore={Boolean(classifieds.data?.hasMore)}
        hasPrevious={paging.hasPrevious}
        nextCursor={classifieds.data?.nextCursor ?? null}
        pageSize={paging.limit}
        onNext={paging.setNext}
        onPrevious={paging.setPrevious}
        onPageSizeChange={paging.setLimit}
      />

      {/* جایگاه پایین صفحه، بعد از صفحه‌بندی. جایگاه میان‌فهرست حالا داخل
          خودِ شبکهٔ کارت‌هاست (بالاتر)، پس دو کادر تبلیغ پشت سر هم نمی‌سازد. */}
      <AdSlot placement={PLACEMENT.CLASSIFIEDS_BOTTOM} />
    </div>
  )
}
